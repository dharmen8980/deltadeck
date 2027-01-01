"""File and folder names under the data dir (and the editor's temporary-file names in the browsed
folder). Changing a value orphans what earlier versions wrote."""

STATE_FILE = "state.json"  # <data_dir>/state.json: {"last_root", "recent"}
SEARCH_DIR = "search"  # <data_dir>/search/<root key>.sqlite3 (+ -wal, -shm, .lock)
SEEN_FILE = "seen.sqlite3"  # <data_dir>/seen.sqlite3, shared by every root
ROOTS_DIR = "roots"  # <data_dir>/roots/<root key>/: one root's store dir
HIDING_FILE = "hiding.json"  # <store dir>/hiding.json
HISTORY_DIR = "history"  # <store dir>/history/<sha256(path)>/<id>(.json)
TRASH_DIR = "trash"  # <store dir>/trash/<id>/{item, manifest.json}
AUDIT_FILE = "audit.jsonl"  # <store dir>/audit.jsonl
ROOT_MARKER_FILE = "root.json"  # <store dir>/root.json: which root the store belongs to

# The editor's temporary files in the browsed folder; .ldv-tmp-* is the app's former name (leftovers
# stay hidden). Never listed nor served, in every mode.
TMP_PREFIX = ".deltadeck-tmp-"
TMP_GLOBS = (f"{TMP_PREFIX}*", ".ldv-tmp-*")
