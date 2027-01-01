"""Git limits, versions, the command-line-scope config applied to every call, and the output shapes
parsed from git (see deltadeck.git)."""

from __future__ import annotations

import os
import re

from ..core.units import KB, MB

GIT_MIN_VERSION = (2, 32)  # GIT_CONFIG_COUNT (2.31, command-line-scope config) and GIT_CONFIG_GLOBAL (2.32)
ATTR_SOURCE_VERSION = (2, 40)  # GIT_ATTR_SOURCE: attributes from a fixed tree, not the work tree
NO_LAZY_FETCH_VERSION = (2, 45)  # GIT_NO_LAZY_FETCH; older git refuses partial clones (see _repo_overrides)
GIT_TIMEOUT = 10.0  # seconds per git call
STATUS_TIMEOUT = 20.0  # status hashes changed files: allow more
DETECT_TIMEOUT = 5.0
DETECT_RETRY_S = 30.0  # a detection that timed out is tried again this long after, not cached
OUTPUT_MAX = 32 * MB  # bytes of stdout read from one git call
STDERR_MAX = 64 * KB
CONFIG_OUTPUT_MAX = 4 * MB  # `git config --list` output
DETECT_OUTPUT_MAX = 64 * KB  # the rev-parse that detects the work tree
STATUS_MAX_ENTRIES = 5000
STATUS_CACHE_S = 1.5  # one status serves a burst of requests (feed + file view)
COUNT_MAX_FILES = 1000  # untracked/new files whose lines are counted by reading them
BLAME_CHUNK = 2000
BLAME_MAX_CHUNK = 5000
CONCURRENCY = 4  # git processes per root at once
BINARY_SNIFF = 8000  # git's own heuristic: a NUL byte in the first 8000 bytes
ERROR_LINE_MAX = 300  # characters of git's first stderr line in an error message

# Command-line-scope config applied to every call (GIT_CONFIG_KEY_n / GIT_CONFIG_VALUE_n).
SAFE_CONFIG: tuple[tuple[str, str], ...] = (
    ("core.fsmonitor", "false"),  # a hook command in the repo config would run on status/diff
    ("core.useBuiltinFSMonitor", "false"),
    ("core.hooksPath", os.devnull),
    ("core.pager", "cat"),
    ("core.untrackedCache", "false"),
    ("core.sshCommand", "false"),
    ("core.askPass", ""),
    ("credential.helper", ""),  # an empty value resets the list
    # No transport at all. GIT_NO_LAZY_FETCH is what stops a partial clone fetching a missing object;
    # this is the second line (per-protocol keys override protocol.allow, so each is set too, and
    # _repo_overrides adds any other protocol.<name>.allow the repository sets).
    ("protocol.allow", "never"),
    *((f"protocol.{p}.allow", "never") for p in ("file", "git", "ssh", "http", "https", "ext")),
    ("core.attributesFile", os.devnull),  # repo config could point it at a file that assigns filters
    ("safe.bareRepository", "explicit"),  # never adopt a bare repo checked into the folder
    ("submodule.recurse", "false"),
    ("diff.ignoreSubmodules", "all"),
    ("status.submoduleSummary", "false"),
    ("log.showSignature", "false"),
    ("blame.ignoreRevsFile", ""),
    ("gc.auto", "0"),
    ("maintenance.auto", "false"),
)
# Filter driver keys blanked for every driver the repository defines (an empty clean/smudge/process
# means "no filter"; required=false so the missing filter is not an error).
FILTER_KEY = re.compile(r"^filter\.(.+)\.(clean|smudge|process|required)$", re.DOTALL)
PROTOCOL_KEY = re.compile(r"^protocol\.(.+)\.allow$", re.DOTALL)
REMOTE_KEY = re.compile(r"^remote\.(.+)\.(promisor|uploadpack)$", re.DOTALL)
EMPTY_TREE = {"sha1": "4b825dc642cb6eb9a060e54bf8d69288fbee4904",
              "sha256": "6ef19b41225c5369f1c104d45d8d85efa9b057b53b14b4b9b939dd74decc5321"}
OID = re.compile(r"^[0-9a-f]{40}([0-9a-f]{24})?$")
VERSION = re.compile(r"git version (\d+)\.(\d+)")

# Fields of the lines parsed from git output.
ORDINARY_FIELDS = 9  # status --porcelain=v2 "1 XY sub mH mI mW hH hI path"
RENAME_FIELDS = 10  # "2 XY sub mH mI mW hH hI Xscore path" (NUL origPath)
UNMERGED_FIELDS = 11  # "u XY sub m1 m2 m3 mW h1 h2 h3 path"
NUMSTAT_FIELDS = 3  # "added\tremoved\tpath"
LS_TREE_FIELDS = 4  # "mode type oid size" before the tab
BLAME_HEADER_FIELDS = 3  # "oid orig-line final-line [count]"
DETECT_LINES = 3  # rev-parse: is-inside-work-tree, toplevel, object format
SYMLINK_MODE = "120000"
