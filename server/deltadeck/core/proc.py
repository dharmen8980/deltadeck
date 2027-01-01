"""Child processes with a deadline and an output cap: the child runs in its own session, stdin
closed, and on timeout, overflow or any error its whole process group is killed."""

from __future__ import annotations

import contextlib
import os
import selectors
import signal
import subprocess
import time

from .units import KB

KILL_WAIT_S = 5  # how long to wait for a killed child to be reaped
READ_CHUNK = 64 * KB


class SpawnError(Exception):
    """The program could not be started; .error is the OSError."""

    def __init__(self, error: OSError):
        super().__init__(str(error))
        self.error = error


class ProcTimeout(Exception):
    """The deadline passed before the child exited."""


class OutputTooLarge(Exception):
    """stdout exceeded the cap."""


def kill_quietly(p: subprocess.Popen) -> None:
    """SIGKILL the child's process group and the child, then reap it; never raises."""
    with contextlib.suppress(ProcessLookupError, PermissionError, OSError):
        os.killpg(p.pid, signal.SIGKILL)
    with contextlib.suppress(Exception):
        p.kill()
    with contextlib.suppress(Exception):
        p.wait(timeout=KILL_WAIT_S)


def run_capped(argv: list[str], *, cwd: str, env: dict[str, str], timeout: float, limit: int,
               stderr_max: int) -> tuple[int, bytes, bytes]:
    """(returncode, stdout, stderr). SpawnError if it cannot start, ProcTimeout after `timeout`
    seconds, OutputTooLarge when stdout exceeds `limit` bytes; stderr past `stderr_max` is dropped."""
    try:
        p = subprocess.Popen(argv, cwd=cwd, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, start_new_session=True, close_fds=True)
    except OSError as e:
        raise SpawnError(e) from e
    out, err = bytearray(), bytearray()
    deadline = time.monotonic() + timeout
    sel = selectors.DefaultSelector()
    try:
        sel.register(p.stdout, selectors.EVENT_READ)
        sel.register(p.stderr, selectors.EVENT_READ)
        while sel.get_map():
            left = deadline - time.monotonic()
            if left <= 0:
                raise ProcTimeout()
            for key, _ in sel.select(left):
                chunk = os.read(key.fd, READ_CHUNK)
                if not chunk:
                    sel.unregister(key.fileobj)
                    continue
                if key.fileobj is p.stdout:
                    out += chunk
                    if len(out) > limit:
                        raise OutputTooLarge()
                elif len(err) < stderr_max:
                    err += chunk
        try:
            rc = p.wait(timeout=max(0.1, deadline - time.monotonic()))
        except subprocess.TimeoutExpired:
            raise ProcTimeout() from None
    except BaseException:
        kill_quietly(p)
        raise
    finally:
        sel.close()
        for f in (p.stdout, p.stderr):
            with contextlib.suppress(Exception):
                f.close()
    return rc, bytes(out), bytes(err)
