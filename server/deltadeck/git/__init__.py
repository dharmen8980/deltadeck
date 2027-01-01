"""Read-only git awareness: uncommitted changes (status + line counts), the HEAD version of a file
and blame, for the current root when it is inside a git work tree.

The browsed repository is untrusted. Its config can name programs that git runs on its own
(core.fsmonitor, clean/smudge/process filters, textconv, external diff, hooks, pagers, ssh and
credential helpers, ...), so every call goes through `GitRepo.run` (repo.py):

- an argument list (never a shell), cwd at the work tree, stdin closed, a timeout (the whole
  process group is killed) and a cap on the output;
- a minimal environment: no system or global config, no inherited GIT_* variables, no prompts,
  no optional locks (status never refreshes or writes the index), no lazy fetches (git 2.45+;
  older git refuses partial clones), literal pathspecs, attributes from the empty tree rather
  than the work tree's .gitattributes (git 2.40+);
- command-line-scope config (GIT_CONFIG_COUNT, which beats every config file) that switches off
  fsmonitor, hooks, pagers, transports and credential helpers, refuses embedded bare repos and
  blanks every filter driver, protocol policy and promisor remote the repository's config
  defines (listed with `git config -l` first);
- only subcommands that read: rev-parse, symbolic-ref, config -l, status, diff-index, ls-tree,
  cat-file (no --filters / --textconv) and blame, with --no-ext-diff / --no-textconv where they
  apply and --ignore-submodules=all (status would otherwise run git in each submodule).

Paths are root-relative and go through PathGuard (or, for files deleted since HEAD, the same
lexical check as the seen history); denied and ignored names are never listed nor served from
history. See docs/security.md and docs/git.md.

Modules: constants (limits, versions, SAFE_CONFIG), exe (find_git, base_env), process (run_git,
GitError), repo (GitRepo), status / blob / blame (its views), link (GitLink, open_repo), routes
(/api/git/*)."""
