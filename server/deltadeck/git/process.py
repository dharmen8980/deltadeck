"""Running git: one capped child process (core.proc) per call, its errors as GitError, and the
command-line-scope config passed in the environment."""

from __future__ import annotations

from ..core.errors import HttpError
from ..core.proc import OutputTooLarge, ProcTimeout, SpawnError, run_capped
from .constants import ERROR_LINE_MAX, GIT_TIMEOUT, OUTPUT_MAX, STDERR_MAX


class GitError(HttpError):
    pass


def run_git(exe: str, args: list[str], *, cwd: str, env: dict[str, str], timeout: float = GIT_TIMEOUT,
            limit: int = OUTPUT_MAX) -> tuple[int, bytes, bytes]:
    """(returncode, stdout, stderr). GitError 504 on timeout, 413 when stdout exceeds `limit`.
    The child runs in its own session so a timeout kills anything it started too."""
    try:
        return run_capped([exe, *args], cwd=cwd, env=env, timeout=timeout, limit=limit, stderr_max=STDERR_MAX)
    except SpawnError as e:
        raise GitError(503, f"could not run git: {e.error.strerror or e.error}") from e.error
    except ProcTimeout:
        raise GitError(504, "git took too long") from None
    except OutputTooLarge:
        raise GitError(413, "git output too large") from None


def config_env(base: dict[str, str], pairs: list[tuple[str, str]] | tuple[tuple[str, str], ...]) -> dict[str, str]:
    """A copy of `base` with `pairs` as command-line-scope config (GIT_CONFIG_COUNT, which beats
    every config file)."""
    env = dict(base)
    env["GIT_CONFIG_COUNT"] = str(len(pairs))
    for i, (k, v) in enumerate(pairs):
        env[f"GIT_CONFIG_KEY_{i}"] = k
        env[f"GIT_CONFIG_VALUE_{i}"] = v
    return env


def first_line(err: bytes) -> str:
    text = err.decode("utf-8", "replace").strip()
    return text.splitlines()[0][:ERROR_LINE_MAX] if text else ""
