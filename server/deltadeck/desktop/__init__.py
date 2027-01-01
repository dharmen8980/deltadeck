"""Desktop mode (`--desktop`): the server runs as a child of the Electron shell.

- The folder dialog and PDF export go through the shell's loopback "bridge" (POST JSON,
  `Authorization: Bearer <token>`, Host 127.0.0.1:<bridge port>): no osascript/zenity, no
  Playwright / system Chrome (playwright is never imported in this mode).
- Once uvicorn accepts connections, one line `DELTADECK_READY http://127.0.0.1:<port>/` goes to stdout.
- The shell keeps our stdin open; EOF (it quit or died) -> graceful uvicorn shutdown, hard
  os._exit after HARD_EXIT_S.
Stdlib only (asyncio streams): no new runtime dependencies."""

from .bridge import BridgeClient, check_bridge
from .pdf import BridgePdfRenderer
from .picker import bridge_picker
from .server import GRACEFUL_S, make_server, ready_line, start_stdin_watchdog

__all__ = ["GRACEFUL_S", "BridgeClient", "BridgePdfRenderer", "bridge_picker", "check_bridge", "make_server", "ready_line",
           "start_stdin_watchdog"]
