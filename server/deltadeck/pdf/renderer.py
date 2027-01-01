"""PDF export: render the static `/print` page in the system Google Chrome (headless,
through Playwright) and return the PDF bytes.

Network lockdown:
- Chrome runs with a throw-away profile in the system temp dir (deleted on close) and
  with background networking, component updates, sync, default apps, domain reliability,
  metrics/crash reporting and first-run disabled.
- `--host-resolver-rules` makes every host except 127.0.0.1 unresolvable.
- A context-wide `route('**/*')` handler aborts every HTTP(S) request whose origin is not
  this server's own `http://127.0.0.1:<port>`; service workers are blocked so nothing bypasses it.
- Playwright's `route` does not see WebSockets, so a `route_web_socket('**/*')` handler
  closes every WebSocket whose origin is not this server (the server has none, so in
  practice all of them). The print page's CSP (`connect-src 'self'`) and the resolver rules
  above block external WebSockets as well.
- The PDF is returned from memory; nothing is written inside the docs root.
"""

from __future__ import annotations

import asyncio
import collections
import contextlib
import logging
import shutil
import tempfile
import time
from http import HTTPStatus

from .chrome import CHROME_ARGS, PROFILE_PREFIX, find_chrome, sweep_stale_profiles
from .guards import LOG_NAME, make_route_guard, make_ws_guard
from .job import MARGINS, PdfError, PdfJob, pdf_templates, print_url

log = logging.getLogger(LOG_NAME)

READY_TIMEOUT_MS = 45_000
NAV_TIMEOUT_MS = 20_000
IDLE_CLOSE_S = 60.0
IDLE_CHECK_MIN_S = 0.5  # shortest sleep of the idle closer
READY_POLL_MS = 100  # how often the page's __PDF_READY__ is checked (desktop: READY_POLL_MS)
BLOCKED_KEEP = 200  # recent blocked URLs kept on the renderer
VIEWPORT = {"width": 900, "height": 1200}  # desktop: PDF_RENDER_WINDOW_SIZE
ERROR_DETAIL_MAX = 300  # chars of an exception's first line in an error answer (desktop: ERROR_DETAIL_MAX)


def _first_line(e: Exception) -> str:
    return str(e).splitlines()[0][:ERROR_DETAIL_MAX] if str(e) else ""


class PdfRenderer:
    """One headless Chrome at a time; jobs are serialised and the browser is reused
    while idle for less than IDLE_CLOSE_S."""

    def __init__(self, port: int, *, idle_close_s: float = IDLE_CLOSE_S):
        self.origin = f"http://127.0.0.1:{port}"
        self.idle_close_s = idle_close_s
        self._lock = asyncio.Lock()
        self._pw = None
        self._ctx = None
        self._profile: str | None = None
        self._last_used = 0.0
        self._idle_task: asyncio.Task | None = None
        self.blocked: collections.deque[str] = collections.deque(maxlen=BLOCKED_KEEP)  # recent blocked URLs

    async def _ensure(self):
        if self._ctx is not None:
            return self._ctx
        exe = find_chrome()
        if not exe:
            raise PdfError(503, "PDF export needs Google Chrome, which was not found "
                                "(looked in /Applications and ~/Applications; set DELTADECK_CHROME "
                                "to the Chrome executable to override).")
        try:
            from playwright.async_api import async_playwright
        except ImportError:
            raise PdfError(503, "PDF export needs the 'playwright' Python package (uv sync).")
        await asyncio.to_thread(sweep_stale_profiles)
        self._profile = tempfile.mkdtemp(prefix=PROFILE_PREFIX)
        try:
            self._pw = await async_playwright().start()
            self._ctx = await self._pw.chromium.launch_persistent_context(
                self._profile, executable_path=exe, headless=True, args=CHROME_ARGS,
                color_scheme="light", service_workers="block", accept_downloads=False,
                viewport=VIEWPORT, locale="en-US",
                handle_sigint=False, handle_sigterm=False, handle_sighup=False,
            )
            await self._ctx.route("**/*", make_route_guard(self.origin, self.blocked))
            await self._ctx.route_web_socket("**/*", make_ws_guard(self.origin, self.blocked))
        except Exception as e:
            await self._shutdown()
            if isinstance(e, PdfError):
                raise
            raise PdfError(503, f"could not start Google Chrome for PDF export: {type(e).__name__}: {_first_line(e)}")
        log.info("pdf: started headless Chrome (%s)", exe)
        return self._ctx

    async def _shutdown(self) -> None:
        ctx, pw, profile = self._ctx, self._pw, self._profile
        self._ctx = self._pw = self._profile = None
        if ctx is not None:
            with contextlib.suppress(Exception):
                await ctx.close()
        if pw is not None:
            with contextlib.suppress(Exception):
                await pw.stop()
        if profile:
            await asyncio.to_thread(shutil.rmtree, profile, True)

    async def close(self) -> None:
        if self._idle_task is not None:
            self._idle_task.cancel()
            self._idle_task = None
        async with self._lock:
            await self._shutdown()

    async def _idle_closer(self) -> None:
        try:
            while True:
                # sleep only until the idle deadline of the most recent use
                await asyncio.sleep(max(IDLE_CHECK_MIN_S, self._last_used + self.idle_close_s - time.monotonic()))
                async with self._lock:
                    if self._ctx is None:
                        return
                    if time.monotonic() - self._last_used >= self.idle_close_s:
                        await self._shutdown()
                        log.info("pdf: closed idle Chrome")
                        return
        except asyncio.CancelledError:
            pass

    def print_url(self, job: PdfJob) -> str:
        return print_url(self.origin, job)

    async def render(self, job: PdfJob) -> tuple[bytes, dict]:
        async with self._lock:
            try:
                return await self._render_locked(job)
            except PdfError:
                raise
            except Exception as e:
                log.exception("pdf: export failed")
                await self._shutdown()  # start from a fresh browser next time
                raise PdfError(500, f"PDF export failed: {type(e).__name__}: {_first_line(e)}")
            finally:
                self._last_used = time.monotonic()
                if self._ctx is not None and (self._idle_task is None or self._idle_task.done()):
                    self._idle_task = asyncio.create_task(self._idle_closer())

    async def _render_locked(self, job: PdfJob) -> tuple[bytes, dict]:
        ctx = await self._ensure()
        try:
            page = await ctx.new_page()
        except Exception:  # noqa: BLE001 - any failure here means a dead browser
            # The browser died while idle: start a fresh one.
            await self._shutdown()
            ctx = await self._ensure()
            page = await ctx.new_page()
        try:
            from playwright.async_api import TimeoutError as PwTimeout

            try:
                resp = await page.goto(self.print_url(job), wait_until="load", timeout=NAV_TIMEOUT_MS)
            except PwTimeout:
                raise PdfError(504, "timed out loading the print page")
            if resp is None or resp.status != HTTPStatus.OK:
                raise PdfError(503, f"print page unavailable (HTTP {resp.status if resp else '?'}); "
                                    "run 'npm run build' in web/")
            try:
                # Function (not expression) predicates: string expressions would need eval, which the
                # page's CSP (no 'unsafe-eval') forbids.
                await page.wait_for_function("() => window.__PDF_READY__ === true", timeout=READY_TIMEOUT_MS,
                                             polling=READY_POLL_MS)
            except PwTimeout:
                raise PdfError(504, f"document did not finish rendering within {READY_TIMEOUT_MS // 1000}s "
                                    "(diagrams, images or fonts still loading)")
            errors = await page.evaluate("() => window.__PDF_ERRORS__ || {}") or {}
            if errors.get("fatal"):
                raise PdfError(502, f"print page could not render the document: {errors['fatal']}")
            title = (await page.evaluate("() => window.__PDF_TITLE__ || ''")) or job.title
            # orientation=auto: the page picks one from the diagram's aspect ratio
            chosen = await page.evaluate("() => window.__PDF_ORIENTATION__ || ''")
            landscape = (chosen or job.orientation) == "landscape"
            errors["orientation"] = "landscape" if landscape else "portrait"
            header, footer = pdf_templates(PdfJob(**{**job.__dict__, "title": title}))
            data = await page.pdf(
                format="A4" if job.paper == "a4" else "Letter", landscape=landscape,
                print_background=True, prefer_css_page_size=True, margin=MARGINS,
                display_header_footer=True, header_template=header, footer_template=footer,
                outline=True, tagged=True,
            )
            return data, errors
        finally:
            with contextlib.suppress(Exception):
                await page.close()
