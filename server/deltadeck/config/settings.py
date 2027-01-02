"""Runtime settings of one viewer (Settings) and the error for a configuration it refuses."""

from __future__ import annotations

import os
from dataclasses import dataclass, field, replace

from ..core.layout import ROOTS_DIR
from ..core.units import MB
from ..fs.pathnames import canonical_path, fold, path_within, root_key
from .defaults import (
    DEFAULT_DENY,
    DEFAULT_DENY_EXCEPT,
    DEFAULT_HISTORY_KEEP,
    DEFAULT_IGNORE,
    DEFAULT_PORT,
    DEFAULT_SEARCH_MAX_FILES,
    DEFAULT_SEARCH_MAX_MB,
    DEFAULT_SEARCH_MAX_TOTAL_MB,
    DEFAULT_UPLOAD_EXT,
    DEFAULT_UPLOAD_MAX_MB,
    EDIT_MAX_BYTES,
)
from .locations import DEFAULT_DATA_DIR, DEFAULT_UI_DIR


class ConfigError(ValueError):
    pass


@dataclass
class Settings:
    root: str | None  # None: no folder selected yet (the UI offers the folder picker)
    port: int = DEFAULT_PORT
    deny: tuple[str, ...] = DEFAULT_DENY
    # names the built-in deny patterns leave out (templates); --deny patterns still match them
    deny_except: tuple[str, ...] = DEFAULT_DENY_EXCEPT
    # --deny: never lifted by deny_except, also when its text equals a built-in pattern
    deny_extra: tuple[str, ...] = ()
    ignore: tuple[str, ...] = DEFAULT_IGNORE  # the base list: DEFAULT_IGNORE + ignore_extra
    # --ignore: always applied, also to tracked files; a single item can still be shown per path
    ignore_extra: tuple[str, ...] = ()
    search_max_bytes: int = int(DEFAULT_SEARCH_MAX_MB * MB)
    search_max_files: int = DEFAULT_SEARCH_MAX_FILES
    search_max_total_bytes: int = int(DEFAULT_SEARCH_MAX_TOTAL_MB * MB)
    ui_dir: str = DEFAULT_UI_DIR
    # backstop rescans (seconds; None = default, 0 = off): directory pass / full pass
    reconcile_interval: float | None = None
    full_reconcile_interval: float | None = None
    rescan_when_idle: bool = False  # keep the backstop running while no client is connected
    watch: bool = True
    allow_edit: bool = False  # the CLI turns it on unless --read-only / DELTADECK_READ_ONLY=1
    edit_off_reason: str = ""  # why editing is off for this root although allowed (see editable())
    data_dir: str = DEFAULT_DATA_DIR
    history_keep: int = DEFAULT_HISTORY_KEEP
    upload_max_bytes: int = int(DEFAULT_UPLOAD_MAX_MB * MB)
    upload_ext: tuple[str, ...] = DEFAULT_UPLOAD_EXT
    edit_max_bytes: int = EDIT_MAX_BYTES
    lock_root: bool = False  # --lock-root: the browser cannot switch folders
    root_source: str = ""  # "cli" | "env" | "state" | "" (none)
    # --desktop: run under the Electron shell; folder dialog + PDF go through its loopback bridge
    desktop: bool = False
    bridge_url: str = ""  # DELTADECK_BRIDGE_URL, http://127.0.0.1:<port>
    bridge_token: str = field(default="", repr=False)  # DELTADECK_BRIDGE_TOKEN (never logged)
    git: str = ""  # --git / DELTADECK_GIT: "" = find git, "off" = no git features, else the git executable
    allow_reveal: bool = True  # --no-reveal / DELTADECK_NO_REVEAL=1: denied files are never shown, nor listed

    def __post_init__(self) -> None:
        self.root = canonical_path(self.root) if self.root is not None else None
        self.data_dir = canonical_path(self.data_dir)
        self.upload_ext = tuple(sorted({e.strip().lower().lstrip(".") for e in self.upload_ext if e.strip()}))
        self.history_keep = max(1, int(self.history_keep))
        self.deny = tuple(fold(p) for p in self.deny)
        self.deny_except = tuple(fold(p) for p in self.deny_except)
        self.deny_extra = tuple(fold(p) for p in self.deny_extra)
        self.ignore = tuple(fold(p) for p in self.ignore)
        self.ignore_extra = tuple(fold(p) for p in self.ignore_extra)

    def deny_split(self) -> tuple[tuple[str, ...], tuple[str, ...]]:
        """(lifted, strict): the built-in deny patterns, which deny_except lifts, and the rest
        (--deny entries stay strict even when their text equals a built-in one)."""
        builtin = {fold(p) for p in DEFAULT_DENY} if self.deny_except else set()
        extra = set(self.deny_extra)
        lifted = tuple(dict.fromkeys(p for p in self.deny if p in builtin and p not in extra))
        strict = tuple(dict.fromkeys(p for p in self.deny if p not in lifted))
        return lifted, strict

    def data_dir_overlaps_root(self) -> bool:
        return path_within(self.data_dir, self.root) or path_within(self.root, self.data_dir)

    def data_dir_inside_root(self) -> bool:
        return path_within(self.data_dir, self.root)

    @property
    def root_key(self) -> str:
        return root_key(self.root)

    @property
    def store_dir(self) -> str:
        """Per-root recovery store: history, trash and audit of one root never mix with another
        root's (several viewers may share the default data dir)."""
        return os.path.join(self.data_dir, ROOTS_DIR, self.root_key)

    def editable(self) -> Settings:
        """This root's settings: a folder that holds the data dir (or sits inside it) opens read-only,
        so history and trash never land in the browsed tree."""
        if self.allow_edit and self.root is not None and self.data_dir_overlaps_root():
            return replace(self, allow_edit=False, edit_off_reason=(
                f"the data dir {self.data_dir} overlaps this folder; pass --data-dir elsewhere to edit"))
        return self

    def validate(self) -> None:
        """Refuse configurations that would let the recovery store leak into the browsed tree."""
        if self.allow_edit and self.data_dir_overlaps_root():
            raise ConfigError(f"data dir {self.data_dir} must not be inside the root {self.root} "
                              "(nor the root inside the data dir)")

    @classmethod
    def make(
        cls,
        root: str | None,
        *,
        deny: list[str] | None = None,
        ignore: list[str] | None = None,
        no_default_deny: bool = False,
        **kw,
    ) -> Settings:
        d = [] if no_default_deny else list(DEFAULT_DENY)
        d += list(deny or [])
        i = list(DEFAULT_IGNORE) + list(ignore or [])
        kw.setdefault("deny_except", () if no_default_deny else DEFAULT_DENY_EXCEPT)
        return cls(root=root, deny=tuple(d), deny_extra=tuple(deny or []), ignore=tuple(i),
                   ignore_extra=tuple(ignore or []), **kw)
