"""Hidden-file limits, timeouts and intervals (one place for the numbers the hiding modules share)."""

from __future__ import annotations

# settings (hiding.json and one /api/hiding/update)
MAX_RULES = 500  # per folder
MAX_RULE_LEN = 512
MAX_ADD = 100  # add_rules in one update
MAX_PATHS = 500  # show + hide paths in one update
MAX_CHOICES = 5000  # show + hide paths stored per folder

# answers
APPLIED_MAX = 1000  # paths listed in "applied" (each side)
ITEMS_MAX = 5000  # rows of /api/hiding/items
HIDDEN_LIST_MAX = 2000  # entries of one /api/hidden listing

# what git tracks in ignore-list folders (tracked_keep)
TRACKED_MAX = 200_000  # kept paths of tracked_keep
TRACKED_TIMEOUT = 10.0
TRACKED_EVERY_S = 5.0  # refresh_tracked asks git at most this often (unless forced)

# what git ignores (GitIgnored)
IGNORED_TIMEOUT = 10.0  # full query
SCOPED_TIMEOUT = 5.0  # query for new paths
SCOPED_MAX = 200  # more new scopes than this: one full query instead
LISTING_EVERY_S = 5.0  # refresh_for_listing asks git at most this often

# settling an update into the tree
SETTLE_WAIT_S = 0.02  # an update waits this long for the tree to follow (else it answers "pending")
SETTLE_WAIT_ITEMS = 10_000  # a bigger tree takes longer to settle: the update does not wait

# file counts below hidden items (/api/hiding/count)
COUNT_PATHS_MAX = 50  # paths per /api/hiding/count request
COUNT_CAP = 10_000  # files counted below one hidden item ("10,000+")
COUNT_BUDGET_ENTRIES = 100_000  # directory entries one /api/hiding/count request may read
COUNT_BUDGET_S = 1.5
