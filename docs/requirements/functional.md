# Functional requirements

What DeltaDeck does, one observable behaviour per row. This is the checklist for
behaviour-neutral refactors: after each step, every row must still hold. The
measurable side (speed, memory, limits, security rules) is in
[Non-functional requirements](non-functional.md).

- **IDs** are `FR-<AREA>-<NN>` and stable. Never renumber or reuse one. When a
  feature goes away, move its row to [Retired IDs](#retired-ids) with the reason;
  when two rows merge, keep the older ID and retire the other.
- **Code** is `file:line` at commit 2d7f7d0. Paths are relative to
  `server/deltadeck/`, `web/src/` or `desktop/src/` unless they start with
  another folder. Line numbers drift; the symbol near them is what matters.
- **Tests** are `file::test name`. `*.py` is `server/tests/`, `*.test.ts` is
  `web/test/`, `*.test.js` is `desktop/test/`, `smoke.mjs` is `desktop/e2e/`
  (`E2E-dev` / `E2E-pkg` for its dev and packaged modes). "(server side)" means
  only the endpoint the UI relies on is tested. **UNTESTED** means no automated
  test was found.
- There are no component, DOM or browser tests for the web UI. Every React-level
  behaviour (clicks, menus, dialogs, rendering) is UNTESTED apart from the pure
  helpers it calls.
- **Keeping it updated:** a PR that adds, changes or removes a behaviour edits
  its row in the same PR. A refactor PR that moves code updates the Code column.
  When a test is added for an UNTESTED row, fill in Tests and remove it from
  [Coverage gaps](#coverage-gaps).

## Server: HTTP API, folders and roots

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-API-01 | `GET /api/config` | Returns root, version, edit/reveal/hiding/seen/git/desktop flags, deny/ignore lists, upload and edit limits (`upload_max_files` 20), no-store. Same-site requests also get `edit_token` (when editing is on) and `root_token`. | app.py:127-146, 298-306; roots.py:307-311 | test_security_and_api.py::test_config_repo_prefix; test_roots.py::test_no_root_config_matches_root_config; test_edit_disabled_and_auth.py::test_auth; test_seen.py::test_config_and_crud |
| FR-API-02 | `GET /api/tree` | `{files:[{path,name,size,mtime,kind,ext,ignored?}], dirs, ignored_dirs, version, hidden_count}` sorted by path. Git-ignored items are marked. `hidden_count` counts topmost hidden items, without denied ones when reveal is off. Extra query params are ignored. | app.py:308-310; store.py:67-84, 175-200 | test_hiding.py::test_tree_hidden_count, ::test_tree_hidden_param_ignored, ::test_tree_marks_git_ignored_items; test_hidden.py::test_no_reveal_flag |
| FR-API-03 | `GET /api/hidden?path` | Direct children of one hidden folder, folders first, each with reason/rule/choice (size, mtime for files); `{path, reason, truncated, entries}`, max 2000. 400 for a non-folder or a folder that is not hidden, 404 when missing. Denied children only with reveal. Symlinked dirs skipped. | app.py:312-315; hidden.py:240-311 | test_hidden.py::test_hidden_listing, ::test_hidden_listing_inherited_and_choices |
| FR-API-04 | Unknown API paths | Any unmatched `/api/*` returns JSON 404 `{"detail":"Not Found"}`, never the UI. `/api/roots/*`, `/api/seen/*`, `/api/hiding/*` have their own JSON 404. | app.py:340-342; roots.py:447-449; seen.py:520-522; hiding_routes.py:108-110 | test_security_and_api.py::test_headers_hosts_methods |
| FR-API-05 | Static UI mount | The Next.js export is served at `/` after every API route. `/print` serves print.html no-cache, or JSON 404 when not built. A missing UI dir gives 503 with a hint at `/`; the API keeps working. | app.py:149-171; cli.py:69-71 | test_security_and_api.py::test_static_ui_mounted_after_api (missing-UI 503 UNTESTED) |
| FR-API-06 | Error envelope | `HttpError` subclasses (PathError, DocxError, PdfError, GitError, RecoveryError, PickerError) answer `{"detail": msg}` with their own status, not 500. Control-app validation errors are 422 with loc/msg only, never echoing input. | errors.py:13-33; seen.py:371-375 | test_seen.py::test_bad_bodies; all route tests |
| FR-API-07 | No OpenAPI, no telemetry | `docs_url`, `redoc_url`, `openapi_url` are None (`/docs`, `/openapi.json` are 404) on the inner and control apps. | app.py:275-280; roots.py:387-389 | test_security_and_api.py::test_no_openapi_or_docs |
| FR-API-08 | `GET /api/roots` | `{current, recent, picker_available, switch_enabled}`. Recent folders that no longer exist are dropped and the change is saved. | roots.py:262-267, 300-302, 394-396 | test_roots.py::test_pick_switch_forget, ::test_missing_recent_dropped |
| FR-API-09 | `POST /api/roots/pick` | Native folder dialog. 501 no picker, 409 dialog already open, `{cancelled:true}`, `{cancelled:false,current}` after switching, 400 when the chosen folder vanished. | roots.py:404-420 | test_roots.py::test_pick_switch_forget, ::test_only_one_dialog_at_a_time, ::test_picked_folder_that_vanished; test_desktop.py::test_roots_pick_through_bridge |
| FR-API-10 | `POST /api/roots/switch` | Only an exact entry of the recent list (403 otherwise). A path whose canonical form changed is removed from recent and gives 400. Returns `{current}`. | roots.py:422-431 | test_roots.py::test_pick_switch_forget |
| FR-API-11 | `POST /api/roots/forget` | Forgetting the current folder is 400. Otherwise removes it from recent, fixes `last_root`, prunes search indexes, returns roots info. | roots.py:433-442 | test_roots.py::test_pick_switch_forget |
| FR-API-12 | Folder switch lifecycle | Builds and starts the new per-root app, swaps it in under a lock, then stops the old one (SSE streams end, index stops, memory freed). Switches are serialised; in-flight requests finish on their app; switching to the current folder only re-remembers it. | roots.py:107-141, 315-354, 379-383 | test_roots.py::test_switch_ends_old_sse_and_lifespan_real_server, ::test_switches_are_serialised, ::test_switched_away_index_stops_and_is_freed, ::test_control_handlers_run_on_event_loop |
| FR-API-13 | No-folder mode | `/api/config` returns `no_root:true`, root name/path null. Every other `/api/*` (any method) is 409 `no folder selected`. The UI is still served. | roots.py:451-461 | test_roots.py::test_no_root_mode, ::test_no_root_config_matches_root_config |
| FR-API-14 | Recent folders (`state.json`) | `<data>/state.json` holds `{last_root, recent}` (≤10, absolute, deduped), written atomically 0600, read as empty when malformed, not written while the data dir is inside the root. The CLI root is recorded. | config.py:74-75, 347-387; roots.py:269-298 | test_roots.py::test_state_file_malformed_and_mode, ::test_cli_root_recorded_in_state, ::test_data_dir_inside_root_read_only_not_persisted |
| FR-API-15 | Native pickers | macOS osascript `choose folder` (-128 = cancel); Linux zenity (rc 1/5 = cancel). Over 600 s counts as cancel; the child is killed on timeout or shutdown. Other failures are PickerError 500. | roots.py:52-104 | test_roots.py::test_dialog_runner_parsing |
| FR-API-16 | Index pruning on folder changes | Index files are kept only for current and recent folders; others are deleted unless another process holds them. Runs after remember and forget; skipped when the data dir is inside the root. | roots.py:269-288; search.py:305-340 | test_search_index.py::test_prune_indexes |

## Server: hidden and protected files

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-HIDE-01 | Deny list | Built-ins `.env`, `.env.*`, `*.pem`, `*.key`; `.env*.example/.sample/.template` exempt from built-ins only. `--deny` adds strict patterns never lifted. `--no-default-deny` drops built-ins and exemptions. | config.py:18-26, 209-216, 248-263; paths.py:306-324 | test_deny.py::test_custom_deny_and_no_default, ::test_denied_refused_everywhere, ::test_deny_fast_path_matches_is_denied |
| FR-HIDE-02 | Denied refused everywhere | Not in tree, search, git status, seen, completion. Refused by raw, csv, xlsx, docx, pdf, git. Only `/api/file`, `/api/content`, `/api/text` serve them, only with reveal. Everything in a denied folder is denied. | file_routes.py:45-61; paths.py:481-487; hidden.py:280-283 | test_deny.py::test_denied_refused_everywhere; test_pdf.py::test_pdf_refuses_traversal_and_denied; test_git.py::test_status_hides_denied_and_ignored, ::test_denied_file_in_history_is_refused |
| FR-HIDE-03 | Always hidden | `.git`, `.deltadeck-tmp-*`, `.ldv-tmp-*` and an in-root data dir are never listed, served, counted or writable. | paths.py:38-41, 274-300, 352, 431-441 | test_edit_live.py::test_read_endpoints_never_expose_data_dir; test_edit_disabled_and_auth.py::test_read_only_hides_in_root_data_dir; test_edit_integrity.py::test_read_only_hides_case_variant_data_dir; test_hiding.py::test_count_skips_git_dir |
| FR-HIDE-04 | Ignore list | Built-ins `.git`, `.DS_Store`, `node_modules`, `__pycache__`, `.venv`, `venv`, temp patterns; `--ignore` adds. Hidden with reason `ignore` but readable by path. Writing to such a path is 403. | config.py:27-35, 170-172; paths.py:326-346, 538-586; edit.py:178-179 | test_security_and_api.py::test_ignore_list; test_deny.py::test_denied_refused_everywhere |
| FR-HIDE-05 | Tracked beats built-in ignore | A built-in ignore entry never hides a git-tracked file: its folders become partial, untracked siblings stay hidden. Untracked built-in folders hide whole. `--ignore` extras are not lifted. Tracked list asked at open, after passes, after `.git/index` changes. | paths.py:405-413; hiding.py:315-358, 463-492; reconcile.py:332-357 | test_hiding.py::test_builtin_never_hides_tracked_files, ::test_untracked_built_in_folder_hidden_whole, ::test_ignore_flag_not_lifted_by_tracked, ::test_new_commit_shows_after_pass, ::test_tracked_query_once_at_open, ::test_index_change_refreshes_tracked, ::test_builtin_entries, ::test_build_output_not_built_in |
| FR-HIDE-06 | Dotfiles (`hide_dot`) | Names starting with `.` hidden (reason `dot`) even when tracked, still readable. Default on (old prefs without the key read as on); toggled by `/api/hiding/update`. With prefs disabled, dotfiles show. | hiding.py:186-193, 289-290; paths.py:394-395; app.py:201-203 | test_hiding.py::test_dotfiles_hidden_by_default, ::test_show_one_dotfile, ::test_hide_dot_header, ::test_hide_dot_saved_and_old_files_default_on; test_paths.py::test_dotfile_verdicts, ::test_dotfiles_tree_and_hide_dot_off |
| FR-HIDE-07 | Git-ignored (`hide_git`) | Default: shown and marked. With `hide_git`: hidden (reason `git`). Applies live, no-op without git. `.gitignore` and `.git/info/exclude` edits re-queried live. | hidden.py:67-229; store.py:175-205; reconcile.py:368-377 | test_hidden.py::test_git_ignored_shown_by_default, ::test_git_ignored_hidden_and_listed, ::test_gitignore_edit_hides_and_shows, ::test_watch_follows_gitignore, ::test_backstop_pass_picks_up_parent_gitignore, ::test_folder_of_ignored_files_stays_visible; test_hiding.py::test_git_toggle_live, ::test_gitignore_change_marks_live, ::test_git_toggle_without_git, ::test_hide_git_header |
| FR-HIDE-08 | User hide rules | Gitignore-like without negation or `**`; no `/` = name glob on every component, a `/` anchors. Case and Unicode folded. Hides the path and everything below. 500 rules/folder, 512 chars/rule. Rule-hidden files stay readable and editable. | hiding.py:1-20, 40-46, 59-180 | test_hiding.py::test_parse_rule_kinds_and_normalisation, ::test_parse_rule_rejects, ::test_escape_path_round_trip, ::test_escape_path_keeps_trailing_whitespace, ::test_user_rules_matching, ::test_name_glob_rule, ::test_limits |
| FR-HIDE-09 | Show/hide choices and precedence | never > deny > own choice > user pattern > ignore entry > dot > inherited > git. A show lifts only that path. Show inside a user-hidden folder is 400. A hide drops choices below. Redundant shows are pruned. Same path in show and hide is 400. | paths.py:370-424, 431-466; hiding.py:519-675 | test_hiding.py::test_show_choice_beats_builtin, ::test_show_lifts_only_the_path, ::test_deny_wins, ::test_hide_inside_shown, ::test_hide_drops_choices_below, ::test_show_inside_user_hidden_folder_is_400, ::test_redundant_show_choices_pruned, ::test_user_pattern_beats_builtin, ::test_checking_own_rule_removes_it |
| FR-HIDE-10 | `GET /api/hiding` | `{root, enabled, disabled_reason, version, hide_git, hide_dot, git_available, rules, show, hide, extra, always, deny, limits}`, no-store. Cross-site 403; no folder or root mismatch 409. | hiding_routes.py:42-57; hiding.py:500-511 | test_hiding.py::test_state_defaults, ::test_gate, ::test_no_folder |
| FR-HIDE-11 | `GET /api/hiding/items` | Settles a pending update, asks git (≤ once per 5 s), returns rows `{path,name,dir,group,visible,rule?,extra?,choice?,kind?,ext?}` sorted by group then folded path, max 5000. Deny rows absent without reveal. Hidden folders are never walked. | hiding_routes.py:59-74; hiding.py:420-422, 729-817 | test_hiding.py::test_items_groups_and_sort, ::test_items_no_deny_with_no_reveal, ::test_items_cap, ::test_items_settle_a_pending_update, ::test_items_queries_git_throttled |
| FR-HIDE-12 | `GET /api/hiding/count` | 1-50 paths (400 otherwise); counts files below each up to 10,000 (`more`). ≤100k entries or 1.5 s per request; unfinished paths are null. No symlink follow; `.git` and data dir skipped; refused paths omitted. | hiding_routes.py:76-87; hidden.py:34-36, 314-375 | test_hiding.py::test_count_cap, ::test_count_budget_null, ::test_count_no_symlink_follow, ::test_count_skips_git_dir, ::test_count_refused_path_omitted |
| FR-HIDE-13 | `POST /api/hiding/update` | Body `{root, client?, hide_git?, hide_dot?, add_rules?, remove_rules?, show?, hide?}`; unknown fields 422. Applied in that order, all-or-nothing, 400 with rule/path. 100 adds, 500 paths per update, 5000 stored choices. Publishes `change` then `hiding` (echoes client). Large trees answer `pending`; never waits for the index. | hiding_routes.py:23-34, 89-106; hiding.py:40-52, 376-418, 549-727 | test_hiding.py::test_bad_updates, ::test_update_rejects_removed_fields, ::test_limits, ::test_hide_and_unhide_a_folder_live, ::test_update_answers_before_the_search_index, ::test_update_answers_before_a_big_scan, ::test_reapply_partial_rescan |
| FR-HIDE-14 | Hiding prefs storage | `<data>/roots/<key>/hiding.json`, never in the folder; atomic 0600 under a process lock that merges other apps. Other-root or invalid entries read as defaults; v1 migrated. Disabled when the data dir overlaps the root. Read before the first scan. | hiding.py:195-305; app.py:200-204 | test_hiding.py::test_saved_in_the_data_dir_only, ::test_prefs_survive_a_restart_and_stale_or_bad_files, ::test_migrate_v1, ::test_two_apps_sharing_a_data_dir_merge, ::test_disabled_when_the_data_dir_overlaps, ::test_hiding_on_disk_before_start |
| FR-HIDE-15 | Hiding in read-only / lock-root | `/api/hiding*` keep working with `--read-only` and `--lock-root` (writes only to the data dir). | hiding_routes.py:1-3; roots.py:162-163 | test_hiding.py::test_read_only_and_lock_root |
| FR-HIDE-16 | Hidden reason on metadata | `/api/file` adds `hidden: deny/ignore/user/dot/git` for hidden-but-readable files. | file_routes.py:51-52, 66-72; store.py:214-218 | test_deny.py::test_denied_refused_everywhere |
| FR-HIDE-17 | Hidden left out of derived views | User- and git-hidden paths are absent from git status, seen records, completion. | git.py:536-562; seen.py:385-386; search.py:1245 | test_hiding.py::test_user_hidden_left_out_of_git_status_seen_and_completion; test_hidden.py::test_seen_refuses_git_ignored |
| FR-HIDE-18 | Watcher follows rules | Events inside hidden folders are skipped and do not count toward a big batch; newly ignored folders are not walked. | reconcile.py:359-378; store.py:364-456 | test_hiding.py::test_watcher_events_follow_the_rules; test_hidden.py::test_new_ignored_folder_not_walked |
| FR-HIDE-19 | Symlink visibility | Symlinks to outside, excluded or hidden targets are absent from tree and search. In-root file symlinks show with the target's stat. Symlinked dirs are never descended. | paths.py:599-613; hidden.py:287-290 | test_paths.py::test_outside_symlinks_absent_from_tree_and_search; test_path_edge_cases.py::test_in_root_symlink_refreshed_with_target, ::test_in_root_symlink_live, ::test_long_s_symlink_target_is_denied |
| FR-HIDE-20 | Case/Unicode folding | Deny, ignore, rules, choices match on NFKC+casefold; deny also checks the on-disk spelling, so `ſ` (U+017F) or case variants cannot bypass it. | config.py:82-87; paths.py:494-525 | test_path_edge_cases.py::test_long_s_does_not_bypass_deny, ::test_custom_pattern_unicode_normalisation; test_edit_safety.py::test_case_variant_of_existing_denied |
| FR-HIDE-21 | Git-less fallback | Subfolder root, ignored root, missing or failing git: files show as before and are re-queried next pass. Enabling `hide_git` does not wait for git. | hidden.py:118-206 | test_hidden.py::test_subfolder_root_and_ignored_root, ::test_no_git_or_git_failing, ::test_set_enabled_does_not_wait_for_a_git_query |

## Server: search and completion

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-SEARCH-01 | `GET /api/search` | `{indexing, indexed_files, indexable_files, limit_reached, limit_reason, names (≤20), content (limit ≤50)}`. Empty `q` returns status only. | app.py:319-321; search.py:1116-1124, 1153-1211 | test_security_and_api.py::test_search_features; test_search_index.py::test_api_reports_coverage |
| FR-SEARCH-02 | File-name search | Every term a case-insensitive substring of the path; all-in-basename first, then shorter, then alphabetical. Folder and type filters apply. | search.py:1162-1174 | test_security_and_api.py::test_search_features |
| FR-SEARCH-03 | Content query | Contentless FTS5, `unicode61 remove_diacritics 2`. Terms quoted and ANDed, last one prefix, bm25. `folder` subtree; `types` comma list, `(none)` = no extension. Syntax errors or busy db give empty content. | search.py:47-50, 70-104, 1176-1198 | test_security_and_api.py::test_search_features; test_search_index.py::test_snippets_read_from_disk_with_diacritics |
| FR-SEARCH-04 | Snippets from disk | Index holds tokens only; snippets read through the path guard at query time. Lines with all terms first; ≤5 lines × 300 chars with ranges. Changed hits that no longer match are dropped. docx uses cached markdown within 2 s per query, then listed without lines. | search.py:40-45, 106-225, 1126-1151, 1213-1229 | test_search_index.py::test_snippets_read_from_disk_with_diacritics, ::test_snippets_follow_changed_and_deleted_files, ::test_snippets_are_path_guarded, ::test_docx_snippets_from_cache_and_budget, ::test_hit_changed_on_disk_before_the_watcher_saw_it; test_path_edge_cases.py::test_match_lines_prefers_lines_with_all_terms |
| FR-SEARCH-05 | What is indexed | markdown, mermaid, code, json, csv, text, docx ≤ `--search-max-mb` (2 MB). Hidden and denied never. Corrupt docx not indexed, failure remembered. | search.py:39, 264-268, 666-698 | test_docx.py::test_search_indexes_docx_and_reindexes, ::test_corrupt_docx_not_indexed; test_search_index.py::test_unreadable_files_take_no_slot_and_are_not_reread, ::test_failed_conversions_are_remembered_across_restarts |
| FR-SEARCH-06 | Index caps | `--search-max-files` 100k, `--search-max-total-mb` 2048. Over a cap, files chosen deterministically by kind rank and reported via `limit_reached`/`limit_reason`. Re-plans in the background, ≤ once per 5 s. | config.py:36-38; search.py:60-62, 225-262, 857-880, 934-963 | test_search_index.py::test_caps_and_status, ::test_plan_selection_is_deterministic, ::test_changes_under_a_cap_avoid_a_full_replan, ::test_room_under_a_byte_cap_is_used_without_a_replan, ::test_replans_are_throttled_and_off_the_change_handler, ::test_cap_options_from_cli_and_env |
| FR-SEARCH-07 | Persistent index and fallbacks | `<data>/search/<root key>.sqlite3`; restarts re-read only changed (size, mtime). Schema mismatch, corrupt or foreign file rebuilds. Symlinked db not followed. Falls back to a temp file (overlap, unwritable, held elsewhere) or memory (temp dir in root). Abandoned temps swept. | app.py:184-189; search.py:1-15, 270-375, 454-603 | test_search_index.py::test_persists_and_restarts_incrementally, ::test_mismatched_db_is_rebuilt, ::test_corrupt_or_foreign_db_is_rebuilt, ::test_symlinked_db_is_not_followed, ::test_data_dir_inside_root_uses_temp_file, ::test_temp_dir_inside_root_uses_memory, ::test_unwritable_data_dir_falls_back_to_temp, ::test_same_root_twice_second_uses_temp, ::test_sweep_temp_removes_only_abandoned; test_complete.py::test_old_schema_is_rebuilt |
| FR-SEARCH-08 | Live index updates | Each change applied in publish order on one worker thread. Builds in the background at startup. Hide/show never waits for it. | app.py:212-235, 252; search.py:881-912, 1084-1114 | test_search_index.py::test_insert_update_delete_rename; test_edit_live.py::test_live_updates_once; test_hiding.py::test_update_answers_before_the_search_index |
| FR-SEARCH-09 | Index resilience | Old SQLite: tombstones rebuilt by count or bytes. Disk full: keeps what was indexed, retries ≤ once per 60 s. Corruption at runtime or query time resets once. Damaged segments found on restart. | search.py:54-64, 620-665, 766-783, 913-933 | test_search_index.py::test_tombstones_rebuilt_when_too_many, ::test_tombstones_rebuilt_by_bytes_in_the_background, ::test_disk_full_keeps_what_was_indexed, ::test_corruption_while_running_resets, ::test_damaged_segments_are_found_on_restart, ::test_damage_found_by_a_query_rebuilds_once, ::test_failed_write_is_retried_on_a_later_change, ::test_stop_closes_and_releases |
| FR-SEARCH-10 | `GET /api/complete` | `{names:[{name,def,files}], capped}`. prefix 1-64 chars, limit 1-50 (400), non-integer limit 422. Ranking: definitions, language family, folder, top folder, usage, length. `path` only ranks, never read. Empty without an index. | app.py:323-331; search.py:42-44, 1231-1280 | test_complete.py::test_api_complete, ::test_complete_ranking, ::test_complete_scan_cap, ::test_complete_prefix_is_literal, ::test_complete_without_index, ::test_names_follow_files |
| FR-SEARCH-11 | Identifier extraction | Definitions and words per language family; ≤500 names/file, ≤64 chars; keywords, hex-like and long non-definition words dropped. | names.py:15-99 | test_complete.py::test_extract_python, ::test_extract_js_ts, ::test_extract_java_cs_shell_css_sql, ::test_extract_caps_per_file |

## Server: git

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-GIT-01 | Detection | On when the root or a parent is a work tree; subfolder roots get a prefix. `--git PATH/off`; else PATH, usual places, Xcode. Min 2.32. Not a repo or root inside `.git` turns git off. Detection timeouts retried after 30 s; other failures cached. | git.py:49-55, 146-233, 731-810 | test_git.py::test_not_a_repo_turns_git_off, ::test_git_off_setting, ::test_find_git_and_setting, ::test_subfolder_root, ::test_root_inside_dot_git, ::test_detection_timeout_is_retried_after_a_backoff, ::test_detection_other_failures_are_cached |
| FR-GIT-02 | `repo_prefix`, `git_enabled` | Root path relative to the nearest `.git` ancestor with trailing `/` (or ''); used in PDF footers and Copy path. | app.py:115-124, 208, 300; file_routes.py:198 | test_security_and_api.py::test_config_repo_prefix |
| FR-GIT-03 | `GET /api/git/status` | `{head, branch, prefix, files:[{path,status,origPath,added,removed,binary,kind,mtime,size}], truncated}`, mtime desc. ≤5000 entries; lines counted for ≤1000 new files; cached 1.5 s. Hidden, denied, outside paths omitted. Unborn HEAD OK. | git_routes.py:35-38; git.py:58-60, 423-562 | test_git.py::test_status_counts_and_kinds, ::test_status_hides_denied_and_ignored, ::test_unborn_head |
| FR-GIT-04 | `GET /api/git/file` | `{path, status, origPath, head:{oid,size,text,binary,tooLarge}, headCommit, exists}`. Deleted files pass a lexical check; renames read the original; symlink blobs binary; docx converted; >2 MB tooLarge. 403 refused, 404 missing. | git_routes.py:40-43; git.py:579-663 | test_git.py::test_file_head_versions, ::test_renamed_file_head_version, ::test_denied_file_in_history_is_refused, ::test_rename_from_denied_name_shows_nothing_of_it, ::test_symlink_to_denied_file_is_refused; test_docx.py::test_git_head_docx_is_converted |
| FR-GIT-05 | `GET /api/git/blame` | start ≥1, count 1-5000 (default 2000). `{path, start, total, tracked, lines, commits}`. >2 MB 413, binary 400, untracked/no HEAD `tracked:false`. | git_routes.py:45-49; git.py:61-62, 665-730 | test_git.py::test_blame, ::test_blame_too_large |
| FR-GIT-06 | Git route gating | Cross-site 403; git off 404; GET/HEAD only; no-store. | git_routes.py:12-33 | test_git.py::test_cross_site_and_methods |
| FR-GIT-07 | Untrusted-repo hardening | Arg list, minimal env (no system/global config, no `GIT_*`, no prompts, no optional locks, no lazy fetch, literal pathspecs, empty-tree attributes). Config disables fsmonitor, hooks, pagers, transports, credential helpers, filters. Read-only subcommands; never writes in the repo. | git.py:1-22, 93-145, 326-383 | test_git.py::test_malicious_config_does_not_run, ::test_partial_clone_never_fetches, ::test_worktree_attributes_assign_no_filter, ::test_never_writes_inside_the_repo |
| FR-GIT-08 | Git process limits | 10 s timeout (status 20 s) killing the process group, 32 MB stdout, 64 KB stderr, ≤4 processes per root. Status timeout is an error response. | git.py:52-63, 235-295 | test_git.py::test_timeout_kills_git, ::test_output_limit, ::test_status_timeout_is_an_error_not_a_crash |

## Server: editing and recovery

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-EDIT-01 | Edit on by default | On unless `--read-only`/`DELTADECK_READ_ONLY` (`--allow-edit` hidden no-op). Off: every `/api/edit/*` 403 `editing disabled`; config `edit_enabled:false` + `edit_off_reason`. | config.py:295-297, 425; edit_routes.py:43-45; app.py:205, 335-336 | test_edit_disabled_and_auth.py::test_disabled_by_default, ::test_cli_edit_default_and_read_only, ::test_settings_from_args_and_env |
| FR-EDIT-02 | `PUT /api/edit/file` | `{path, content, base_sha256?, create?}`. Create exclusive (404 no parent, 409 exists). Save needs matching base hash else 409 with `current`. Deleted target or folder 409. Unchanged content not written. Atomic, keeps mode, history copy first. >2 MB 413, docx 415. | edit_routes.py:144-149, 204-206; edit.py:30-32, 338-381, 411-449 | test_edit_ops.py::test_save_atomic_conflict_history, ::test_atomic_write_failure_leaves_no_temp; test_edit_integrity.py::test_create_never_replaces_a_file_that_appeared; test_docx.py::test_docx_not_editable |
| FR-EDIT-03 | `POST /api/edit/mkdir` | Creates missing parents; existing path 409. | edit_routes.py:208-210; edit.py:383-397, 451-461 | test_edit_ops.py::test_mkdir_copy |
| FR-EDIT-04 | `POST /api/edit/move` | `{from, to, overwrite?, create_parents?}`. Case-only renames work; same name or into itself 400; folder with denied entries 403; existing dest 409 unless overwrite (file over file, history first); missing dest folder 404 unless create_parents; cross-device 400. History rekeyed; SSE carries a rename. | edit_routes.py:155-159, 212-214; edit.py:463-516 | test_edit_ops.py::test_history_follows_move, ::test_case_only_rename; test_edit_safety.py::test_folder_moves_and_deny_contents; test_reconcile.py::test_case_only_rename_leaves_no_ghost |
| FR-EDIT-05 | `POST /api/edit/copy` | Files only (400). Existing dest 409, missing folder 404. Mode kept; atomic, exclusive. | edit_routes.py:162-164, 216-218; edit.py:518-535 | test_edit_ops.py::test_mkdir_copy |
| FR-EDIT-06 | `POST /api/edit/delete` | Moves to per-root trash (manifest first); `{path, trash_id, kind}`. Folder with denied entries 403, symlink 403, changed meanwhile 409. | edit_routes.py:220-222; edit.py:537-555; recovery.py:259-289 | test_edit_ops.py::test_delete_restore_purge |
| FR-EDIT-07 | Trash list/restore/purge | `GET trash` items; `restore {id, to?}` (occupied 409, parents created, history rekeyed, bad id 404); `purge {id}` or `{all:true}` (neither 400). | edit_routes.py:167-175, 224-234; edit.py:557-602; recovery.py:28-45, 291-330 | test_edit_ops.py::test_delete_restore_purge |
| FR-EDIT-08 | File history | `GET history` keeps `--history-keep` (50) versions; `history/content` text ≤2 MB with `X-History-Truncated/-Sha256/-Size`; `history/restore` saves current first, identical returns `unchanged:true`, missing 404. | edit_routes.py:177-179, 236-252; edit.py:604-645; recovery.py:163-257 | test_edit_ops.py::test_save_atomic_conflict_history (pruning to `--history-keep`), ::test_history_content_headers_and_truncation; test_edit_integrity.py::test_history_restore_identical_is_noop |
| FR-EDIT-09 | `GET /api/edit/audit` | limit 1..1000 (100), newest first from `audit.jsonl` (0600, append-only). No contents ever; no digest for `.env` saves. | edit_routes.py:254-256; recovery.py:332-371; edit.py:445-447 | test_edit_ops.py (asserted in op tests); test_edit_integrity.py |
| FR-EDIT-10 | `POST /api/edit/upload` | Fields dir, overwrite, create_dir; ≤20 files/fields. Per-file `--upload-max-mb` (25) while streaming (413); ext on `--upload-ext` (415). Names sanitised; clashes get ` (n)` up to 999 unless overwrite (history first). Missing dir 404 unless create_dir. | edit_routes.py:115-137, 258-275; edit.py:240-265, 647-702 | test_edit_ops.py::test_upload; test_edit_safety.py::test_upload_name_rules |
| FR-EDIT-11 | Write path rules | Rejects empty, `.`, `..`, absolute, backslash, NUL, control and bidi chars, >255 bytes, leading space, trailing space/dot, deny and always-hidden names, symlinks on the path, ambiguous case variants (409), ignore-list paths (403), realpath escapes. | edit.py:26-28, 44-185, 231-237 | test_edit_safety.py::test_traversal_and_bad_names, ::test_symlinks_refused, ::test_case_variant_of_existing_denied; test_edit_integrity.py::test_symlink_swap_race_never_writes_outside; test_hidden.py::test_edit_refuses_hidden |
| FR-EDIT-12 | `.env` editing after reveal | An existing `.env`/`.env.*` can be saved after reveal with editing on: no history, no audit digest, `/api/file` `editable:true`. Creating one 403. Keys and `--deny` files stay read-only. | config.py:21-23; edit.py:187-229, 416-420; file_routes.py:73-75; paths.py:314-324 | test_env_edit.py::test_save_env_after_reveal, ::test_env_edit_refusals, ::test_env_edit_needs_reveal_and_editing |
| FR-EDIT-13 | Per-root recovery store | `<data>/roots/<sha256(root)[:24]>/` 0700 with a `root.json` marker; mismatched marker refused. Data dir overlapping the root (incl. case/Unicode variants) refuses `create_app` or opens read-only. | config.py:90-92, 224-246; edit.py:276-307 | test_edit_integrity.py::test_recovery_store_is_per_root, ::test_store_marker_mismatch_refused, ::test_case_and_unicode_variant_data_dir_refused; test_edit_disabled_and_auth.py::test_data_dir_inside_root_refused, ::test_cli_overlapping_data_dir_opens_read_only; test_roots.py::test_edit_mode_per_root, ::test_root_holding_data_dir_opens_read_only |
| FR-EDIT-14 | Serialised mutations, live once | Each edit runs under one lock in `Store.mutate`; its change is published (SSE + index) exactly once before the response. OS errors map to 409/404/403/500. Errors are no-store. | edit.py:35-42, 310-327; edit_routes.py:182-199; store.py:568-575 | test_edit_live.py::test_live_updates_once |

## Server: reading files

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-READ-01 | `GET /api/file` | `{path (on-disk spelling), name, size, mtime, kind, ext, mime, hidden?, editable?}`; revealed responses no-store. | file_routes.py:63-81 | test_security_and_api.py::test_kinds_and_raw |
| FR-READ-02 | Kind and MIME | Extension map first (`Dockerfile.md` is markdown); Dockerfile variants code; no extension text; else NUL in first 8 KB = binary. Images/svg/pdf inline MIME. | paths.py:43-46, 79-121 | test_security_and_api.py::test_kinds_and_raw |
| FR-READ-03 | `GET /api/content` | `{path, text (invalid UTF-8 replaced), size, truncated:false, sha256, mtime}`; >2 MB 413 `{detail, size}`. | file_routes.py:83-94; readers.py:16, 138-147 | test_large.py::test_content_413_and_small_file_whole |
| FR-READ-04 | `GET /api/text` | `start, length, line` → segments + gaps. ≤256 KB whole; else 128 KB head + tail. length ≤1 MB. `line` gives a 256 KB window. Segments snap to lines and never split UTF-8. | file_routes.py:96-104; readers.py:16-20, 40-168 | test_large.py::test_initial_head_and_tail, ::test_chunk_capped_and_aligned, ::test_line_lookup, ::test_no_newline_never_splits_utf8; test_path_edge_cases.py::test_line_lookup_with_line_longer_than_window |
| FR-READ-05 | `GET /api/raw` | png/jpg/gif/webp/svg/pdf inline (SVG sandbox CSP, PDF CSP); others octet-stream attachment. nosniff, no-cache, ETag; matching If-None-Match gives 304. Denied refused. | file_routes.py:31-40, 106-126 | test_security_and_api.py::test_kinds_and_raw, ::test_raw_answers_304_for_a_matching_etag |
| FR-READ-06 | `GET /api/csv` | .csv/.tsv only (400). Dialect sniffed. One page ≤5000 rows within cell/column/length/char budgets, with totals (estimated past 64 MB). Offset checkpoints kept for 8 files. | file_routes.py:128-135; readers.py:21-33, 171-329 | test_security_and_api.py::test_csv_xlsx, ::test_csv_truncation, ::test_csv_wide_and_long_cells_capped, ::test_csv_huge_file_row_count_estimated; test_table_paging.py::test_csv_pages, ::test_csv_checkpoints_recorded_and_used, ::test_csv_multiline_quoted_fields_across_pages, ::test_csv_invalid_utf8_and_cr_lines_keep_offsets, ::test_csv_checkpoints_reset_when_file_changes, ::test_tsv_pages, ::test_csv_estimated_total_on_deep_pages, ::test_paging_routes |
| FR-READ-07 | `GET /api/xlsx` | .xlsx only (400), corrupt 422. Sheets with counts, clamped sheet, ≤1000 rows/page. Counts cached per file signature. | file_routes.py:137-147; readers.py:22, 332-401 | test_table_paging.py::test_xlsx_sheets_and_pages, ::test_xlsx_page_from_counting_pass_on_other_sheet; test_security_and_api.py::test_csv_xlsx |
| FR-READ-08 | `GET /api/docx` | format html/markdown (400 otherwise); non-docx 400. >20 MB 413, unreadable 404, busy >30 s 503. Markdown-only skips images; both formats share one conversion. | file_routes.py:149-170; docx.py:35-51, 617-800 | test_docx.py::test_api_docx, ::test_api_docx_size_limit, ::test_markdown_only_skips_images, ::test_busy_conversion_answers_503_and_indexing_has_its_own_lock, ::test_markdown_and_html_requests_share_one_conversion |
| FR-READ-09 | Docx safety | Allow-listed HTML tags/attrs, safe hrefs, document style map ignored; DOCTYPE/ENTITY refused; zip-bomb, ratio, member, XML, image limits; encrypted/OLE refused; truncated at a block. | docx.py:35-300, 569-616 | test_docx.py::test_sanitizer_strips_dangerous_markup, ::test_safe_href, ::test_mammoth_style_map_in_the_document_is_ignored, ::test_entity_declarations_refused, ::test_zip_bomb_refused, ::test_too_many_parts_and_large_xml, ::test_total_xml_limit, ::test_image_limits, ::test_truncation_at_a_block, ::test_corrupt_and_unsupported_files |
| FR-READ-10 | Docx to markdown | Headings, lists, tables (rowspan keeps columns), notes, bookmarks, escapes. | docx.py:334-568 | test_docx.py::test_html_and_markdown, ::test_markdown_escapes_and_consecutive_lists, ::test_rowspan_keeps_markdown_columns, ::test_style_map_and_quiet_style_notes, ::test_bookmark_anchor_kept |
| FR-READ-11 | Docx cache | ≤16 entries / 96 MB keyed by signature; background results do not evict; blob cache by git oid for HEAD. | docx.py:50-51, 703-805 | test_docx.py::test_cache_invalidated_on_change, ::test_cache_is_bounded, ::test_background_results_do_not_evict, ::test_blob_conversion_is_cached |
| FR-READ-12 | `GET /api/pdf` | paper a4/letter, orientation portrait/landscape/auto, toc. PDF attachment (ASCII + UTF-8 filename), no-store, `X-PDF-Mermaid-Errors/-Image-Errors/-Orientation`. Cross-site 403; not md/mmd/docx 400; too large 413; no print.html 503; HEAD 405. | file_routes.py:172-210; pdf.py:38-46, 196-229 | test_pdf.py::test_pdf_refuses_traversal_and_denied, ::test_pdf_only_markdown_and_mermaid, ::test_pdf_refuses_cross_site_requests, ::test_pdf_head_and_auto_orientation, ::test_pdf_end_to_end; test_docx.py::test_pdf_export_accepts_docx_only_same_site |
| FR-READ-13 | Local PDF renderer | System Chrome (`DELTADECK_CHROME`) via Playwright imported on first export; one job at a time; browser closed after 60 s idle; non-viewer requests aborted, websockets closed; stale profiles swept; header and footer with repo path and page n of m. | pdf.py:38-377; app.py:174-181 | test_pdf.py::test_same_origin, ::test_route_guard_aborts_external_requests, ::test_ws_guard_closes_websockets, ::test_idle_closer_closes_at_the_idle_deadline, ::test_sweep_stale_profiles, ::test_pdf_end_to_end |
| FR-READ-14 | Reveal denied files | `reveal=1` on a same-site request with reveal on: file/content/text serve a denied file, no-store, `hidden:'deny'`, logged. Other routes still refuse. | file_routes.py:43-64 | test_hidden.py::test_reveal; test_env_edit.py::test_save_env_after_reveal |
| FR-READ-15 | Path resolution errors | Missing path or NUL 400; absolute, traversal, denied/always-hidden (requested or resolved), symlinked parents, excluded 403; missing 404; non-regular 400. Returns on-disk spelling. | paths.py:538-597 | test_paths.py::test_traversal_refused, ::test_valid_paths_work, ::test_resolve_modes |

## Server: seen history

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-SEEN-01 | `GET /api/seen` | `{records:[{root,path,mtime,size,viewedAt}], since}`; now-hidden paths filtered out. | seen.py:399-411 | test_seen.py::test_config_and_crud, ::test_since_is_set_once_per_root |
| FR-SEEN-02 | `GET /api/seen/snapshot` | `{snapshot}` text or null; not-allowed path 403. | seen.py:413-422 | test_seen.py::test_config_and_crud; test_docx.py::test_seen_digest_uses_markdown |
| FR-SEEN-03 | `POST /api/seen/get` | `{root, paths (≤20000)}` → records for allowed paths. | seen.py:330-331, 424-432 | test_seen.py::test_config_and_crud |
| FR-SEEN-04 | `POST /api/seen/commit` | Needs an existing visible file. Absent text keeps the snapshot, null drops it. `textSha256` re-reads the file (docx via markdown) and stores only on match. Publishes `seen {paths, client}`. | seen.py:334-342, 434-464 | test_seen.py::test_commit_needs_a_visible_file, ::test_commit_by_digest_match, ::test_commit_by_digest_mismatch_drops_the_copy, ::test_commit_by_digest_missing_and_oversize |
| FR-SEEN-05 | `POST /api/seen/mark` | Marks only files the tree shows, deduped; publishes `seen`. | seen.py:349-360, 466-480 | test_seen.py::test_config_and_crud |
| FR-SEEN-06 | `POST /api/seen/forget` | `{forgotten: n}`; publishes `seen {forgotten:true}`. | seen.py:345-346, 482-494 | test_seen.py::test_forget |
| FR-SEEN-07 | `POST /api/seen/rename` | Moves records for a file or folder prefix; not-allowed 403. | seen.py:363-365, 496-505 | test_seen.py::test_rename_file_and_folder, ::test_path_refusals |
| FR-SEEN-08 | `POST /api/seen/clear` | Clears the root, resets `since`, always publishes `seen {cleared:true}`. | seen.py:507-518 | test_seen.py::test_clear |
| FR-SEEN-09 | Seen errors | No folder 409; overlap 403; root mismatch 409 `reload`; db unopenable 503, sqlite error 500; bad body 422; hidden/denied/git-ignored 403. | seen.py:300-307, 377-397 | test_seen.py::test_path_refusals, ::test_bad_bodies, ::test_no_folder_mode, ::test_data_dir_overlap_disables, ::test_unwritable_data_dir_disables, ::test_roots_are_namespaced_and_switch |
| FR-SEEN-10 | Seen storage | `<data>/seen.sqlite3` (WAL, 0600, no symlink follow), namespaced by canonical root. Snapshot ≤2M chars; all ≤1000 / 64M chars (oldest dropped); ≤20000 rows/root. Disk full drops old snapshots, keeps the record. | seen.py:1-10, 35-58, 86-300 | test_seen.py::test_limits_and_pruning, ::test_disk_full_keeps_the_record, ::test_roots_are_namespaced_and_switch |
| FR-SEEN-11 | Seen gate | Works with `--lock-root`; POSTs go through RootGate; body limit `SEEN_JSON_MAX`, larger 413. | seen.py:43-44; roots.py:162, 189 | test_seen.py::test_lock_root_keeps_history, ::test_gate, ::test_body_limit |
| FR-SEEN-12 | Seen SSE | `seen` events published on the current root's store reach `/api/events`. | seen.py:388-390; store.py:929-931 | test_seen.py::test_events_published_to_the_root_store, ::test_seen_event_on_the_sse_stream |

## Server: live updates

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-LIVE-01 | `GET /api/events` (SSE) | `:connected` + retry 3000, then `change {version, added, modified, deleted, renames, dirs_changed, hidden_changed, ignored_changed}`, `seen`, `hiding`. Ping 15 s. no-cache, `X-Accel-Buffering: no`. Ends on folder switch or shutdown (1 s grace). | events.py:15-44; store.py:87-106, 144, 905-942 | test_live.py::test_sse_change_event_real_server; test_seen.py::test_seen_event_on_the_sse_stream; test_roots.py::test_switch_ends_old_sse_and_lifespan_real_server |
| FR-LIVE-02 | Startup sequence | Bind loop, refresh tracked (forced), refresh git-ignored, full scan, reset reconciler, background index build, start reconciler and watcher. Shutdown closes streams, hiding, index, PDF renderer. | app.py:243-273 | test_roots.py::test_switch_ends_old_sse_and_lifespan_real_server (indirect) |
| FR-LIVE-03 | File watcher | watchfiles, 400 ms debounce, restart backoff 1…600 s, full pass 3 s after each start. `.gitignore` re-queries git; `.git/index` refreshes tracked after 1 s. ≥2000-path batch: directory pass after 2 s, full after 10 s (≤1/60 s). Root events: quick pass; outside-root: full pass. | reconcile.py:37-46, 332-444 | test_reconcile.py::test_watcher_updates_without_any_backstop_timer, ::test_watch_loop_restarts_after_error_and_requests_full_pass, ::test_watcher_that_ends_is_restarted, ::test_large_batch_requests_a_directory_pass_then_a_full_one, ::test_root_event_requests_a_directory_pass_not_a_full_one, ::test_path_outside_root_requests_full_pass; test_live.py::test_watcher_picks_up_changes |
| FR-LIVE-04 | Backstop intervals | Directory pass 300 s (60 network, 30 watcher down); full 1800 s (600, 300). `--rescan-interval`, `--full-rescan-interval` override, 0 = off. Network volumes detected by mount type. | reconcile.py:27-95, 225-238; config.py:308-313, 409-416 | test_reconcile.py::test_backstop_intervals_are_honoured, ::test_zero_intervals_turn_the_timers_off, ::test_backstop_intervals_defaults_and_remote, ::test_mount_type_of_the_root_filesystem, ::test_rescan_options_from_cli_and_env, ::test_watcher_down_shortens_the_directory_pass |
| FR-LIVE-05 | Idle pause | Timers pause with no SSE client and no HTTP request for 600 s unless `--rescan-when-idle`; a pass runs when a client returns. | app.py:101-112, 351; reconcile.py:36, 172-186 | test_reconcile.py::test_timers_pause_without_clients_and_resume, ::test_no_pause_when_configured, ::test_http_requests_count_as_activity, ::test_wake_while_idle_runs_when_a_client_returns |
| FR-LIVE-06 | Wake / volume return | Clock drift >30 s (checked every 60 s) or the root volume leaving and returning triggers passes. | reconcile.py:34-35, 188-223 | test_reconcile.py::test_wake_or_clock_jump_triggers_a_pass, ::test_root_volume_gone_and_back_triggers_passes |
| FR-LIVE-07 | Pass semantics | Directory pass re-lists only dirs whose (mtime, ctime, inode) changed (or modified <3 s ago): creates, deletes, renames, moves. Full pass catches in-place edits. Both respect deny/ignore; a cancelled pass commits nothing; paced. | store.py:1-65, 777-904 | test_reconcile.py::test_directory_pass_catches_create_delete_rename_and_moves, ::test_directory_pass_misses_in_place_edit_full_pass_catches_it, ::test_directory_pass_relists_only_changed_directories, ::test_racy_directories_are_always_relisted, ::test_directory_pass_respects_deny_and_ignore, ::test_cancelled_pass_commits_nothing, ::test_sweep_and_full_scan_agree; test_live.py::test_reconcile_catches_changes_without_watcher |
| FR-LIVE-08 | Rename inference | Delete + add with same (size, mtime_ns, basename) is a rename; edit-API moves always are; case-only renames leave no ghost. | store.py:557-566, 629-776 | test_live.py::test_rename_inference, ::test_in_place_file_rename_inferred; test_reconcile.py::test_case_only_rename_leaves_no_ghost, ::test_old_spelling_alone_finds_the_renamed_entry; test_path_edge_cases.py::test_stale_upsert_does_not_drop_fresh_row |

## Server: CLI, configuration and desktop mode

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-CLI-01 | Entry point and bind | `deltadeck` / `python -m deltadeck` always binds 127.0.0.1. `--port` (8765). uvicorn `proxy_headers=False`, `server_header=False`, 3 s graceful shutdown. | config.py:16-17; cli.py:55-92; \_\_main\_\_.py | test_roots.py::test_cli_exits (partial) |
| FR-CLI-02 | Flags and env | `--root --port --deny --no-default-deny --ignore --search-max-mb --search-max-files --search-max-total-mb --ui-dir --read-only --allow-edit --data-dir --history-keep --upload-max-mb --upload-ext --lock-root --desktop --rescan-interval --full-rescan-interval --rescan-when-idle --git --no-reveal`, each with `DELTADECK_*` env where listed. CLI > env > default; truthy = 1/true/yes/on. | config.py:270-330, 390-438 | test_deny.py::test_settings_from_args_and_env; test_edit_disabled_and_auth.py::test_settings_from_args_and_env; test_search_index.py::test_cap_options_from_cli_and_env; test_reconcile.py::test_rescan_options_from_cli_and_env; test_desktop.py::test_settings_desktop_flag; test_git.py::test_find_git_and_setting; test_hidden.py::test_no_reveal_flag; test_packaging.py::test_ui_dir_flag (`--history-keep`, `--upload-max-mb`, `--upload-ext` in test_edit_disabled_and_auth.py) |
| FR-CLI-03 | Legacy env prefix | Each `DELTADECK_X` falls back to `DOCS_VIEWER_X`; new wins. | config.py:332-339 | test_deny.py::test_former_env_prefix_still_read |
| FR-CLI-04 | Other env vars | `DELTADECK_CHROME` (PDF Chrome path); `DELTADECK_BRIDGE_URL/TOKEN` read only in desktop mode, token not in repr; `XDG_DATA_HOME`. | pdf.py:129-132; config.py:57-63, 191-194, 434-435 | test_packaging.py::test_data_dir_when_installed_is_per_user; test_desktop.py::test_settings_desktop_flag (`DELTADECK_CHROME` UNTESTED) |
| FR-CLI-05 | Default data and UI dirs | Data: `<repo>/.data` in a checkout, else `$XDG_DATA_HOME/deltadeck` or `~/.local/share/deltadeck`. UI: `<package>/ui` if it has index.html, else `<repo>/web/out` (also named by the not-built hint). | config.py:39-68 | test_packaging.py::test_ui_bundled_in_package_wins, ::test_ui_falls_back_to_checkout_web_out, ::test_ui_missing_everywhere_names_web_out, ::test_data_dir_in_checkout_is_dot_data, ::test_data_dir_when_installed_is_per_user |
| FR-CLI-06 | Startup checks | Exits when the root is missing, `--lock-root` has no root, or `--desktop` lacks a valid bridge env (URL exactly `http://127.0.0.1:<port>`, token ≥16 printable ASCII). Prints root and source, UI warning, read-only reason, overlap note, lock-root notice, URL. | cli.py:55-92; desktop.py:53-67 | test_roots.py::test_cli_exits; test_edit_disabled_and_auth.py::test_cli_overlapping_data_dir_opens_read_only; test_desktop.py::test_desktop_without_bridge_env_exits, ::test_check_bridge |
| FR-CLI-07 | `--self-check` (hidden) | Only as the sole argument: imports app and desktop, checks FTS5 with the tokenizer (and contentless_delete), docx conversion, watchfiles native backend, no playwright when frozen. Prints `DELTADECK_SELF_CHECK ok …`. Run by `build-server.sh`. | cli.py:15-57; desktop/scripts/build-server.sh | UNTESTED in pytest (runs in CI desktop-release build) |
| FR-CLI-08 | Desktop process contract | With `--desktop`: prints `DELTADECK_READY http://127.0.0.1:<bound port>/` once listening; stdin EOF → graceful shutdown (2 s), hard `os._exit` after 3 s; exits if the server never started; never imports playwright; config `desktop:true`. | desktop.py:1-9, 37-43, 249-301; cli.py:95-107 | test_desktop.py::test_ready_line_pick_and_stdin_eof, ::test_stdin_watchdog_sets_should_exit, ::test_desktop_never_imports_playwright |
| FR-CLI-09 | Desktop bridge client | POST JSON to the shell's loopback bridge (Bearer token, Host 127.0.0.1:<port>, Connection close; req ≤1 MB, resp ≤512 MB). `/pick`: path or cancel, busy 409, auth/unreachable PickerError, timeout (10 min) cancel. `/pdf`: print URL, templates, margins, paper, orientation, timeouts; serialised; errors 500-504; must start `%PDF-`; missing orientation defaults to the job's. | desktop.py:46-247; app.py:174-181 | test_desktop.py::test_picker_success_and_cancel, ::test_picker_409_auth_and_unreachable, ::test_picker_timeout_is_cancel, ::test_roots_pick_through_bridge, ::test_pdf_success_and_payload, ::test_pdf_footer_escaped, ::test_pdf_error_mapping, ::test_pdf_auth_and_unreachable, ::test_pdf_missing_orientation_defaults, ::test_pdf_renders_serialised, ::test_api_pdf_in_desktop_app |

## Server: request security

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-SEC-01 | Security headers | Every response (incl. 400/404/405) has the strict CSP (unless the route sets its own), `Referrer-Policy: no-referrer`, nosniff. No CORS. | app.py:48-98 | test_security_and_api.py::test_headers_hosts_methods |
| FR-SEC-02 | Method restriction | GET/HEAD only, except `/api/edit` (EditGate) and `/api/roots`, `/api/seen`, `/api/hiding` (RootGate). Else 405 with `Allow: GET, HEAD`. | app.py:51-74; roots.py:250 | test_security_and_api.py::test_headers_hosts_methods; test_edit_disabled_and_auth.py::test_auth |
| FR-SEC-03 | Host / DNS rebinding | Only Host 127.0.0.1 or localhost (400). `X-Forwarded-Host` and `Forwarded host=` must be loopback too. | app.py:76-83, 350; http_common.py:12, 35-55 | test_security_and_api.py::test_headers_hosts_methods; test_path_edge_cases.py::test_forwarded_host_checked |
| FR-SEC-04 | Same-site check | Sec-Fetch-Site absent/same-origin/none and Origin absent or an http loopback origin. Gates tokens in config, reveal, pdf, git, hiding GETs. | http_common.py:58-75 | test_pdf.py::test_pdf_refuses_cross_site_requests; test_git.py::test_cross_site_and_methods; test_hiding.py::test_gate; test_edit_disabled_and_auth.py::test_auth |
| FR-SEC-05 | EditGate | Exactly one `X-Edit-Token` (hmac compare, 32 random bytes per root app); same-origin if sent; Origin in 127.0.0.1/localhost on the port or 3000; JSON (multipart for upload). Else 403 or 405. Body limits from Content-Length and streaming (413); bad Content-Length 400. | edit_routes.py:17-112; app.py:346-349; edit.py:292 | test_edit_disabled_and_auth.py::test_auth, ::test_body_size_limit |
| FR-SEC-06 | RootGate | POSTs need `X-Root-Token` (per launch, survives switches), same-origin, allowed Origin, JSON. Bodies buffered under 64 KB (seen: `SEEN_JSON_MAX`), else 413. `--lock-root` gives 403 on `/api/roots` only. Other methods 405. | roots.py:143-218, 239, 248-250 | test_roots.py::test_gate, ::test_lock_root; test_seen.py::test_gate, ::test_body_limit; test_hiding.py::test_gate |
| FR-SEC-07 | Browser cannot name folders | New folders come only from the native dialog, `--root` or `DELTADECK_ROOT`; switch accepts only exact recent entries. | roots.py:1-5, 422-431 | test_roots.py::test_pick_switch_forget |
| FR-SEC-08 | No writes in the browsed folder on overlap | Data dir overlapping the root: editing refused/read-only, seen 403, hiding prefs off, index in temp or memory, state.json not saved, data dir hidden from reads. | config.py:218-246; seen.py:300-307; hiding.py:195-201; app.py:184-195; roots.py:290-298 | test_seen.py::test_data_dir_overlap_disables; test_hiding.py::test_disabled_when_the_data_dir_overlaps; test_search_index.py::test_data_dir_inside_root_uses_temp_file; test_roots.py::test_data_dir_inside_root_read_only_not_persisted; test_edit_live.py::test_read_endpoints_never_expose_data_dir |
| FR-SEC-09 | Reveal switch | `--no-reveal`: denied files never shown (no `.env` edit), absent from `/api/hidden`, items, counts, `hidden_count`. | config.py:196, 320-322, 436; file_routes.py:54-64; app.py:310, 315 | test_hidden.py::test_no_reveal_flag, ::test_reveal; test_hiding.py::test_items_no_deny_with_no_reveal |
| FR-SEC-10 | Symlink-safe IO | Writes through dir fds with O_NOFOLLOW, same-dir temps, exclusive create, `rename_noreplace` (RENAME_EXCL / RENAME_NOREPLACE), fsync of files and dirs, no leftover temps. Reads never cross symlinked dirs. | fsops.py:18-143; edit.py:338-381; paths.py:571-574 | test_edit_integrity.py::test_symlink_swap_race_never_writes_outside; test_edit_safety.py::test_symlinks_refused; test_edit_ops.py::test_atomic_write_failure_leaves_no_temp |
| FR-SEC-11 | Private data files | Dirs 0700; state, hiding, manifests, seen db, audit 0600; JSON written O_EXCL/O_NOFOLLOW, fsync, os.replace. | config.py:366-387; seen.py:100-104; recovery.py:67-80, 337-347 | test_roots.py::test_state_file_malformed_and_mode |
| FR-SEC-12 | Raw file CSPs | SVG: `sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:`. PDF: `default-src 'none'; object-src 'self'; …`. Re-exported from app.py. | file_routes.py:31-32, 112-116; app.py:22 | test_security_and_api.py::test_kinds_and_raw |

## Web UI: shell, routing and caching

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-UI-01 | Boot / config gate | Fetches `/api/config` first with a skeleton; if unreachable, mounts the shell, which shows errors and reconnects. | components/app-shell.tsx:1000-1040 | UNTESTED |
| FR-UI-02 | No-folder chooser | With `no_root`: "No folder selected" with recent folders (remove buttons) and Choose folder when a picker exists. | components/root-switcher.tsx:226-295; components/app-shell.tsx:1032 | test_roots.py::test_no_root_mode (server side) |
| FR-UI-03 | URL routing | `/?p=<path>&hl=<q>&hll=<line>#<hash>` is the single source of open file, highlight and target; driven by `history`, hashchange, popstate. | hooks/use-route.ts:1-60, 99-232; lib/constants/url-params.ts (ROUTE_PARAM); lib/store/create-store.ts | history-index.test.ts (position part only) |
| FR-UI-04 | Back / Forward buttons | Header ← / → move through places visited in this tab, disabled at the ends, tooltip shows the shortcut. | components/file-header.tsx:150-163; hooks/use-route.ts:214-232; lib/history-index.ts | history-index.test.ts (all 4); app-keys.test.ts::shortcut labels per platform |
| FR-UI-05 | Breadcrumbs | Root + segments; earlier segments reveal that folder; last truncates with tooltip and shows an amber dot when unsaved. | components/file-header.tsx:322-383 | UNTESTED |
| FR-UI-06 | File meta line | Size · relative modified time, or "Folder". | components/file-header.tsx:384-391 | format.test.ts::format: plural, formatBytes, whenMs |
| FR-UI-07 | Live status dot | Green/amber/red for stream open/connecting/reconnecting. | components/file-header.tsx:426-441; hooks/use-events.ts:7-112 | UNTESTED |
| FR-UI-08 | Copy path | Copies `repo_prefix + path`, toasts. | components/file-header.tsx:310-314, 443-447 | UNTESTED |
| FR-UI-09 | Raw open / download | Images/PDF: open raw in new tab; others: download; hidden for protected files. | components/file-header.tsx:316-319, 448-460 | UNTESTED |
| FR-UI-10 | Read-only badge | Lock badge with `edit_off_reason` or `--read-only` tooltip. | components/file-header.tsx:394-404; components/app-shell.tsx:955 | test_edit_disabled_and_auth.py (server side) |
| FR-UI-11 | Appearance | Light / Dark / System (next-themes). | components/file-header.tsx:75-103; components/theme-root.tsx | UNTESTED |
| FR-UI-12 | Code theme | Default / Dracula / Dark+, saved as `viewer.codeTheme` (default removes key), applied to viewer, fenced code and editor without reload. | components/file-header.tsx:104-113; lib/constants/storage-keys.ts; lib/code-theme.ts; lib/code-theme-pref.ts; components/edit/code-editor.tsx:212-353 | code-theme.test.ts (all 4) |
| FR-UI-13 | Dark+ semantic colours | Calls, types, constants, variables coloured like VS Code (code grammars only). | lib/semantic-tokens.ts; lib/shiki.ts | semantic-tokens.test.ts (all 8) |
| FR-UI-14 | Reading width | Markdown/docx: Narrow 42rem / Medium 56rem / Wide 72rem / Full (default), `viewer.readingWidth`. | components/file-header.tsx:165-192, 462; lib/constants/storage-keys.ts; lib/panel-size.ts:93-116; lib/layout-prefs.ts:75-81 | panel-size.test.ts::reading width prefs |
| FR-UI-15 | Sidebar collapse | Cmd/Ctrl+B or trigger; cookie; width kept; overlay sheet on mobile. | components/ui/sidebar.tsx:32, 84-105; hooks/use-mobile.ts | UNTESTED |
| FR-UI-16 | Panel resize | Drag edge (role=separator); double-click/Enter resets; arrows 16 px (Shift 64), Home/End; `viewer.sidebarWidth`/`viewer.tocWidth`; ranges 192-640 (≤50%) and 160-448 (≤35%), ≥480 px content. | components/resize-handle.tsx:26-156; lib/panel-size.ts:14-91; lib/layout-prefs.ts:21-73 | panel-size.test.ts (all) |
| FR-UI-17 | Prefs robustness | Blocked storage reads as default and still applies for the session; null removes the key. | lib/prefs.ts:11-62; lib/store/create-store.ts; lib/store/use-store.ts | prefs.test.ts (all); util/create-store.test.ts |
| FR-UI-18 | Home view | Root folders and files plus "Recently changed" (15 newest). | components/folder-view.tsx:77-174; components/app-shell.tsx:862-865 | UNTESTED |
| FR-UI-19 | Folder view | Name / Size / Modified table in the current sort. | components/folder-view.tsx:22-75 | UNTESTED |
| FR-UI-20 | File error states | Access refused (403), Not found, Could not open, skeleton, "deleted or moved" alert on live delete. | components/app-shell.tsx:126-220; components/viewers/common.tsx:21-62 | UNTESTED |
| FR-UI-21 | Viewer dispatch | `kind` picks markdown, mermaid, image, pdf, json, csv, xlsx, docx, code, text, binary (unknown → text); protected → ProtectedFileView. | components/app-shell.tsx:96-108, 193-219 | UNTESTED |
| FR-UI-22 | Reveal active file | Ancestors auto-expand, active row scrolls into view, page scrolls to top unless a hash/hl target. | components/app-shell.tsx:478-500; components/file-tree.tsx:691-702 | UNTESTED |
| FR-UI-23 | Tab title | File name, prefixed `● ` when unsaved. | components/app-shell.tsx:404 | UNTESTED |
| FR-UI-24 | Live reload | SSE refreshes tree, forgets cached file data, reloads the viewer in place, follows renames of the open file (toast, route replaced, editor kept), marks deletes; on reconnect forgets caches and resyncs. | components/app-shell.tsx:536-635; hooks/use-events.ts:19-112; lib/file-cache.ts:131-151 | file-cache-core.test.ts::FileStore forgets a path and everything below a folder; test_live.py (server side) |
| FR-UI-25 | Folder switched elsewhere | One warning toast, then the page reloads home. | components/app-shell.tsx:606-633; components/root-switcher.tsx:21-30 | UNTESTED |
| FR-UI-26 | Folder switcher | Folder settings menu: current, recent (click switches, × removes), Choose folder… with waiting toast; asks to save unsaved edits first. | components/root-switcher.tsx:40-224; components/app-shell.tsx:920-922 | test_roots.py::test_pick_switch_forget (server side) |
| FR-UI-28 | Instant re-open | Cached text, docx, first table page, metadata render at once for the same mtime+size; metadata always re-asked; a changed file reloads. | lib/file-cache.ts:1-151; lib/file-cache-core.ts; components/app-shell.tsx:110-124, 676-700 | file-cache-core.test.ts (FileStore tests) |
| FR-UI-29 | Hover/press prefetch | 80 ms dwell, pointer-down (heavy, incl. a table page), keyboard focus; leaving cancels; shared requests fetch once. | components/file-tree.tsx:253-272; lib/file-cache.ts:153-197 | file-cache-core.test.ts (SharedRequests, PrefetchQueue tests) |
| FR-UI-30 | Open-time parallel fetch | First open of a tree-listed file starts content (markdown, mermaid, code, json ≤300 KB) or the first table page (csv, xlsx) alongside metadata; common grammars warmed at idle. | components/app-shell.tsx:703-715, 314 | UNTESTED |
| FR-UI-31 | Rendered caches | Highlighted lines and mermaid SVGs cached so Back and theme-switch-back show at once. | lib/shiki.ts; lib/render-cache.ts; components/viewers/mermaid-viewer.tsx:46-88 | render-cache.test.ts (all) |

## Web UI: file tree

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-TREE-01 | Sidebar header | Root name (home link), Hidden files eye, Folder settings, Sort, Filter. | components/file-tree.tsx:704-830 | UNTESTED |
| FR-TREE-02 | Tree rendering | Folders (chevron, icon, count) before files; "empty"; expand state lifted to the shell. | components/file-tree.tsx:353-447; lib/tree.ts | tree.test.ts::buildTree marks git-ignored folders |
| FR-TREE-03 | Sort | Name or Modified, `viewer.sort`, tree and folder view. | components/file-tree.tsx:718-742; components/app-shell.tsx:77, 276; lib/constants/storage-keys.ts | UNTESTED |
| FR-TREE-04 | Type filter | Kind checkboxes with counts filter tree, recent, matches; Clear; `viewer.kinds`; funnel count. | components/file-tree.tsx:115-128, 562-587, 743-808 | UNTESTED |
| FR-TREE-05 | Text filter | All terms in the path, name matches first, ≤300 results; Esc/× clears. | components/file-tree.tsx:670-689, 810-830, 855-883 | UNTESTED |
| FR-TREE-06 | Recently changed | 10 newest files after filters, relative time. | components/file-tree.tsx:659-668, 907-927 | UNTESTED |
| FR-TREE-07 | Change dots | Blue dot on changed files, ring on the open one until seen, folder dot with "N changed files". | components/file-tree.tsx:274-380; lib/change-rules.ts | change-rules.test.ts::changedDirsOf, ::isNewSince, ::isChangedSince |
| FR-TREE-08 | Changes in filter menu | Changed since viewed (tree, Recently changed and the Filter files... matches; not the search dialog, as docs/changes.md says), Mark all as seen, Clear history… with confirm; `viewer.changedOnly`. | components/file-tree.tsx:489-526, 565-569, 781-802, 941-948 | test_seen.py::test_clear (server side) |
| FR-TREE-09 | Git-ignored dimming | Dimmed with tooltip in tree, search, What's new. | components/file-tree.tsx:300-307, 357-360; lib/git-ignored.ts; components/search-dialog.tsx:193-194 | tree.test.ts::ignoredPaths lists ignored files and folders |
| FR-TREE-10 | Hidden count | Eye shows `hidden_count`, opens the dialog. | components/hidden-files-button.tsx:13-50 | UNTESTED |
| FR-TREE-11 | Context menus (edit) | File: Rename, Move, Duplicate, Copy path, History, New/Upload here, Hide, Delete. Folder and root label equivalents. | components/file-tree.tsx:132-223, 939-943 | UNTESTED |
| FR-TREE-12 | Context menu (read-only) | Copy path and Hide. | components/file-tree.tsx:225-245 | UNTESTED |
| FR-TREE-13 | Drag to move | Rows drag onto a folder or root (confirm); target highlights; 700 ms hover expands. | components/file-tree.tsx:247-251, 596-657; lib/file-ops-plan.ts (dropMovePlan) | file-ops-plan.test.ts::dropping on the folder it is already in…, ::a folder cannot be moved into itself…, ::a sibling whose name starts the same…, ::moves keep the base name… (drag events, highlight, confirm and hover expand UNTESTED) |
| FR-TREE-14 | OS drop upload | Drop on a folder uploads there; on the page uploads to the open file's folder with an overlay. | components/file-tree.tsx:644-655; components/app-shell.tsx:222-258 | test_edit_ops.py::test_upload (server side) |
| FR-TREE-15 | Rows are links | Modifier/middle click keeps browser behaviour; plain click navigates; focusable; mobile closes the overlay. | components/file-tree.tsx:302-316; components/app-shell.tsx:500-535 | UNTESTED |
| FR-TREE-16 | Trash footer | "Trash and activity" in edit mode. | components/file-tree.tsx:951-963 | UNTESTED |
| FR-TREE-17 | Tree load states | Skeleton rows; "Could not load the file tree: …". | components/file-tree.tsx:832-847 | UNTESTED |
| FR-TREE-18 | Optimistic hide | Hidden items leave the sidebar before the server tree updates. | components/app-shell.tsx:386-400; lib/hiding-api.ts; lib/store/create-store.ts | tree.test.ts::withoutHidden drops paths and everything below them |

## Web UI: viewers

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-VIEW-MD-01 | Markdown | GFM, raw HTML sanitised (rehype-sanitize default schema), heading ids (rehype-slug). | components/viewers/markdown-viewer.tsx:325-341; lib/markdown-pipeline.ts | markdown-pipeline.test.ts::script, style and event handlers…, ::javascript: and other unsafe link targets…, ::frames, objects, forms and embedded media…, ::style, srcset and other resource-loading attributes…, ::ids and names are prefixed…, ::GFM still works and headings get slug ids, ::safe raw HTML survives…, ::the change-marks plugin runs after sanitize… |
| FR-VIEW-MD-02 | Heading anchors | Link anchor sets the hash; hash scrolls and stays put while images settle. | components/viewers/markdown-viewer.tsx:192-211, 372-383, 406-430; lib/sticky-scroll.ts | UNTESTED |
| FR-VIEW-MD-03 | Links | External in new tab; in-repo navigate in-app (with anchor); unsupported/outside-root as dotted text. | components/viewers/markdown-viewer.tsx:222-288; lib/paths.ts | UNTESTED |
| FR-VIEW-MD-04 | Images | Relative via `/api/raw`; external never loaded ("external image blocked"); missing "image not available". | components/viewers/markdown-viewer.tsx:130-176; lib/markdown-pipeline.ts (markdownImage) | markdown-pipeline.test.ts::external image sources are never loaded, ::relative images resolve…, ::images that leave the folder…, ::raw <img> with an external src… (the rendered placeholder and onError "not available" UNTESTED) |
| FR-VIEW-MD-05 | Fenced code | shiki in the code theme (≤300 KB), cached, Copy code. | components/viewers/markdown-viewer.tsx:55-126 | UNTESTED |
| FR-VIEW-MD-06 | Mermaid fences | Rendered as diagrams; mermaid preloaded when present. | components/viewers/markdown-viewer.tsx:301-305, 349 | UNTESTED |
| FR-VIEW-MD-07 | Table of contents | h1-h4 "On this page" docked on wide screens, "Contents" block on narrow; active heading; word count. | components/viewers/markdown-viewer.tsx:390-404, 437-451; components/toc.tsx:26-52, 243-401 | UNTESTED |
| FR-VIEW-MD-08 | Search highlight | From a content hit: terms highlighted, scroll to the chosen line (`hl`/`hll`). | hooks/use-highlight.ts:1-147; components/app-shell.tsx:654-666 | highlights.test.ts (both) |
| FR-VIEW-MD-09 | Markdown change marks | Green/amber block bars, dashed red "N blocks removed"; only when compared text equals shown text; not printed. | components/viewers/markdown-viewer.tsx:40-46, 362-370; lib/rehype-change-marks.ts; lib/diff.ts | rehype-change-marks.test.ts (3); diff.test.ts::blockMarks, ::diffMarkdownBlocks…, ::splitMarkdownBlocks |
| FR-VIEW-TOC-01 | TOC/outline list | Fold under parents, arrow keys, filter from N rows (16 for outline), 500 rows per "Show more", folded active lights its parent, active kept in view. | components/toc.tsx:23-358 | UNTESTED |
| FR-VIEW-MMD-01 | Mermaid file | Diagram / Source tabs; errors show with source; title from front matter/accTitle/title. | components/viewers/mermaid-viewer.tsx:90-99, 176-283 | UNTESTED |
| FR-VIEW-MMD-02 | Mermaid safety | External images stripped with a caption of blocked URLs; renders serialised; light copy for print. | lib/mermaid-safety.ts; components/viewers/mermaid-viewer.tsx:24-26, 66-72, 166-170 | mermaid-safety.test.ts::node img: quoted URLs…, ::node img: unquoted http(s) URLs…, ::<img src> in labels…, ::local and data images are left alone, ::isExternal…, ::the placeholder is an inline data URL… (SVG scrub needs a DOM, serialised renders and the print copy UNTESTED) |
| FR-VIEW-SVG-01 | Diagram pan/zoom | Zoom %, reset, in/out, fit; Ctrl/Cmd+wheel or pinch zooms; drag pans. Only mermaid diagrams (`.svg` files use the xml code viewer). | components/zoomable-svg.tsx:40-150; hooks/use-pan-zoom.ts | UNTESTED |
| FR-VIEW-SVG-02 | Full-screen diagram | Prev/next (PgUp/PgDn), +/-/0, arrow pan, Copy SVG, Download SVG/PNG, Esc returns focus. | components/zoomable-svg.tsx:152-532 | UNTESTED |
| FR-VIEW-CODE-01 | Code highlighting | ≤300 KB: plain lines first, on-screen lines highlight first, cached results before paint. | components/viewers/code-viewer.tsx:113-260, 405-431; lib/highlight-plan.ts | highlight-plan.test.ts (3); languages.test.ts (3) |
| FR-VIEW-CODE-02 | Line virtualisation | Only near-viewport lines carry text; selection ends stay filled; print and wrap fill all. | components/viewers/code-viewer.tsx:21-66, 130-206, 261-270; lib/code-window.ts | code-window.test.ts (all 8) |
| FR-VIEW-CODE-03 | `#L` links | Gutter click sets `#L<n>` (replace); target highlighted and centred. | components/viewers/code-viewer.tsx:325, 339-366; lib/code-lines.ts | format.test.ts::code-lines: line hashes and plain lines |
| FR-VIEW-CODE-04 | Copy fidelity | Copy uses source text for unfilled lines, never mark labels or removed lines. | components/viewers/code-viewer.tsx:83-104, 369-389 | UNTESTED |
| FR-VIEW-CODE-05 | Large code fallback | >300 KB (or 413) → chunked TextViewer, bars only. | components/viewers/code-viewer.tsx:406-422 | UNTESTED |
| FR-VIEW-OUT-01 | Code outline | Python, JS/TS, CSS/SCSS/LESS, HTML, Java, C#, shell symbols; side panel or collapsible; click jumps to `#L` and flashes; top-line entry highlights. | components/code-outline.tsx:61-265; lib/outline/* | outline-index.test.ts; outline-{python,javascript,css,html,java,csharp,shell}.test.ts |
| FR-VIEW-OUT-02 | Outline off-thread | Web Worker, per-language chunks, 2 MB cap, 1.5 s budget, sliced fallback, cache of 24 by path/mtime/size/hash. | lib/outline/index.ts; lib/workers/lazy-worker.ts; lib/util/hash.ts; lib/render-cache.ts | outline-index.test.ts::computeOutline…, ::cache…, ::runOutliner…; util/lazy-worker.test.ts; util/hash.test.ts |
| FR-VIEW-OUT-03 | Outline change dots | Entries with changed lines get an amber dot. | components/toc.tsx:210-218; lib/line-marks.ts | line-marks.test.ts::changedSymbols (6) |
| FR-VIEW-TEXT-01 | Chunked text | Head + tail, gap bars "Load 256 KB below/above", "Load all N"; live reload re-fetches loaded ranges (starts over if shrunk). | components/viewers/text-viewer.tsx:21-71, 185-260, 460-535 | UNTESTED |
| FR-VIEW-TEXT-02 | Text `#L` targets | Target in an unloaded region fetches its chunk, then scrolls once. | components/viewers/text-viewer.tsx:261-307 | UNTESTED |
| FR-VIEW-TEXT-03 | Wrap toggle | Sticky toolbar toggle (pressed state). | components/viewers/text-viewer.tsx:196, 538-566 | UNTESTED |
| FR-VIEW-TEXT-04 | Changes in unloaded parts | Chunks around the first 4 changes auto-load; others summarised on the gap bar as n/p stops. | components/viewers/text-viewer.tsx:22, 309-383, 472-497 | line-marks.test.ts::anchorsBetween… |
| FR-VIEW-JSON-01 | JSON viewer | Tree / Source; Expand/Collapse all; Original / Pretty; invalid → text with note; 413 → TextViewer; `#L` opens Source. | components/viewers/json-viewer.tsx:24-272 | UNTESTED |
| FR-VIEW-JSON-02 | JSON change tab | Changed file opens on Source (decided once); pretty mode compares both pretty. | components/viewers/json-viewer.tsx:186-215 | UNTESTED |
| FR-VIEW-CSV-01 | CSV table | Row-range and "first N columns" badges, sort hint. | components/viewers/csv-viewer.tsx:10-60 | test_table_paging.py (server side) |
| FR-VIEW-CSV-02 | Table pager | "Rows a–b of N" (estimated), first/prev/next/last, Go to row. | components/viewers/table-pager.tsx; lib/table-pager.ts | table-pager.test.ts (all 3) |
| FR-VIEW-CSV-03 | Column sort | Header cycles asc/desc/none on the page. | components/viewers/data-table.tsx:340-365 | UNTESTED |
| FR-VIEW-CSV-04 | Row virtualisation | Only visible + overscan rows; fixed widths per page; aria-rowcount/rowindex; all rows for print. | components/viewers/data-table.tsx:30-192, 330-400; lib/virtual-rows.ts | virtual-rows.test.ts (all 6) |
| FR-VIEW-CSV-05 | Copy as TSV | Cmd/Ctrl+A selects all; selection past rendered rows copies the whole page as TSV in display order. | components/viewers/data-table.tsx:267-330; lib/tsv.ts | tsv.test.ts (both) |
| FR-VIEW-CSV-06 | Clipped cell tooltip | Full text on hover. | components/viewers/data-table.tsx:66-73 | UNTESTED |
| FR-VIEW-XLSX-01 | xlsx viewer | Sheet selector (resets page), pager, badges, empty/no-sheet states, follows lost sheets. | components/viewers/xlsx-viewer.tsx:14-101 | UNTESTED |
| FR-VIEW-DOCX-01 | docx viewer | Converted HTML in markdown typography, view-only, TOC, anchors, word count, highlight, change marks, print/PDF; conversion-notes badge, truncation notice, image placeholders. | components/viewers/docx-viewer.tsx:26-206; lib/docx-hast.ts | docx-hast.test.ts (all 7); test_docx.py (server side) |
| FR-VIEW-PDF-01 | PDF viewer | iframe (browser viewer); find bar points to the PDF's own find. | components/viewers/pdf-viewer.tsx:8-30 | UNTESTED |
| FR-VIEW-IMG-01 | Image viewer | Checkerboard, fit width / Actual size, cache-busted on reload, decode error. | components/viewers/image-viewer.tsx:11-40 | UNTESTED |
| FR-VIEW-BIN-01 | Binary viewer | "This file type cannot be previewed". | components/viewers/binary-viewer.tsx:11-30 | UNTESTED |

## Web UI: editor

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-EDITOR-01 | Edit entry | Header Edit, Cmd+I (Mac) / Ctrl+I, or desktop menu opens the lazy editor for editable kinds ≤2 MB when editing is on (protected `.env` only after Show contents). | components/app-shell.tsx:717-743; components/file-header.tsx:405-425; lib/editor-lang.ts; lib/app-keys.ts:20-31 | app-keys.test.ts::Cmd+I edits on a Mac, Ctrl+I elsewhere, ::Shift or Alt never count, ::other layouts: the physical key; editor-lang.test.ts::plain text kinds are editable…, ::the size limit…, ::editor language… |
| FR-EDITOR-02 | CodeMirror | Line numbers, undo, fold, bracket closing, language, theme per code theme and scheme. | components/edit/code-editor.tsx:3-120, 350-480 | UNTESTED |
| FR-EDITOR-03 | Layout and wrap | md/mmd: Editor / Split / Preview (~300 ms preview), `viewer.editMode`; wrap per doc/code `viewer.editWrap.*`. | components/edit/editor-pane.tsx:81-122, 526-598, 740-753; lib/prefs.ts (readChoice); lib/constants/storage-keys.ts (editWrapKey) | prefs.test.ts::readChoice…, ::storage keys keep their saved values (keys only; UI UNTESTED) |
| FR-EDITOR-04 | Save | Cmd/Ctrl+S or Save with base hash; a second Cmd+S during a save saves again after; status text; Saved toast with Restore previous version; over-limit refused. | components/edit/editor-pane.tsx:302-432, 627-643 | test_edit_ops.py::test_save_atomic_conflict_history (server side) |
| FR-EDITOR-05 | Conflict handling | 409 or live change with unsaved edits: banner with diff, Overwrite / Reload theirs / Copy mine. No unsaved edits: reload. Identical text adopted silently. Own saves never count. | components/edit/editor-pane.tsx:230-302, 456-480, 658-693 | test_edit_live.py::test_live_updates_once (server side) |
| FR-EDITOR-06 | Deleted while editing | Banner "Saving will create it again"; not counted as unsaved. | components/edit/editor-pane.tsx:183, 653-657 | UNTESTED |
| FR-EDITOR-07 | JSON validation | Live problem indicator; invalid on save opens a dialog with line/column and Save anyway. | components/edit/editor-pane.tsx:608-618, 759-783; lib/json-problem.ts | editor-helpers.test.ts::invalid JSON reports the line and column…, ::an empty document…, ::an error message without a position…, ::a truncated document… (indicator and dialog UI UNTESTED) |
| FR-EDITOR-08 | Esc / Done | Esc (not in menus, dialogs or the find panel) or Done leaves, asking when unsaved. | components/edit/editor-pane.tsx:434-454; components/edit/code-editor.tsx:468-478 | app-keys.test.ts::shortcut labels per platform (label only) |
| FR-EDITOR-09 | Unsaved guard | Leaving by any route asks Save / Discard / Cancel; tab close/reload triggers beforeunload. | components/app-shell.tsx:424-470, 968-992; hooks/use-route.ts:83-94 | navigation-guard.test.ts::a guard that declines blocks navigate…, ::Back is undone while the prompt is open…, ::Forward is undone while the prompt is open…, ::staying on the same file (hash only) and force skip the guard, ::a stale disposer… (the Save / Discard / Cancel prompt and beforeunload in app-shell UNTESTED) |
| FR-EDITOR-10 | Completion | Code (≥2 letters, not in comments/strings; Ctrl-Space anywhere): language, document words, `/api/complete` names; prose on Ctrl-Space; markdown `](` file links and `#` anchors. | components/edit/completions.ts:1-136; lib/complete.ts | complete.test.ts (all 8); test_complete.py::test_complete_ranking |
| FR-EDITOR-11 | Find/replace | CodeMirror panel via Cmd/Ctrl+F, toolbar, desktop menu; viewer find bar disabled while editing. | components/edit/code-editor.tsx:456-457; components/find/find-controller.tsx:100-150 | UNTESTED |
| FR-EDITOR-12 | Image paste/drop | Markdown: uploads to `assets/image-YYYYMMDD-HHMMSS.png` and inserts `![](assets/…)` as its own paragraph; non-images toast. | components/edit/editor-pane.tsx:482-523; lib/pasted-images.ts | editor-helpers.test.ts::images go to an assets folder…, ::the stamp is local YYYYMMDD-HHMMSS…, ::image names…, ::links are relative to the document's folder… (upload, insertion and toasts UNTESTED) |
| FR-EDITOR-13 | New file opens in editor | Created files open straight in the editor. | components/app-shell.tsx:780-787, 826-835 | UNTESTED |
| FR-EDITOR-14 | Own saves are seen | Saves recorded as seen at once; `.env` saves not tracked. | components/app-shell.tsx:410-420, 855-858; hooks/use-change-tracker.ts:59-62 | UNTESTED |
| FR-EDITOR-15 | Version history button | Toolbar opens the history sheet. | components/edit/editor-pane.tsx:633 | UNTESTED |

## Web UI: find and global search

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-FIND-01 | Find bar keys | Cmd/Ctrl+F opens (seeded from selection or last search); Enter/Cmd+G/F3 next, Shift previous; Alt+C/W/R by key position; Esc closes and returns focus; dialogs keep their keys. | components/find/find-controller.tsx; components/find/find-bar.tsx:54-130; lib/find/keys.ts | find.test.ts::find keys…, ::seedFromSelection…, ::seed from the global search…, ::menu echo…; page-events.test.js::find menu items dispatch deltadeck:find with their action |
| FR-FIND-02 | Matching engine | Debounced; plain (case-insensitive), whole word, regex (errors shown); single-line matches; capped "5,000+"; worker budget; accents not folded; CRLF-aware. | lib/find/core.ts; lib/find/run.ts; lib/workers/lazy-worker.ts; components/find/use-find.ts | find.test.ts (engine tests); util/lazy-worker.test.ts |
| FR-FIND-03 | Find navigation | "N of M"/"No results" announced; wrap cue; first match on screen; Enter during a search applies after; persists across files and live changes near the same match. | components/find/find-bar.tsx:17-190; components/find/use-find.ts:42-174 | find.test.ts::counter and stepping, ::shiftPos…, ::registry… |
| FR-FIND-04 | Find in code/text | Whole text incl. unloaded lines/chunks; gutter, marks, removed lines never match. | components/viewers/code-viewer.tsx:290-323; components/viewers/text-viewer.tsx:384-423; lib/find/targets.ts; lib/util/binary-search.ts | find.test.ts::line mapping…, ::large file…, ::lowerBound; util/binary-search.test.ts |
| FR-FIND-05 | Find in documents | Rendered text of md/docx/mermaid (soft breaks = spaces, `<br>`/blocks = lines), skipping controls and the print copy; opens collapsed `<details>`. | lib/find/dom.ts; lib/find/skip.ts | find.test.ts::documents skip their controls…, ::flatten… (2) |
| FR-FIND-06 | Find in tables | Every cell of the page in display order incl. header; current cell outlined and scrolled. | components/viewers/data-table.tsx:194-246; lib/find/targets.ts | find.test.ts::cells… (5) |
| FR-FIND-07 | Find in JSON tree | Visible keys/values; says how many more the source has. | components/viewers/json-viewer.tsx:144-160 | UNTESTED |
| FR-FIND-08 | No-text sources | PDF, image, binary show a reason; folder listings, diffs, blame search the main area. | components/viewers/common.tsx:16-19; components/find/use-find.ts:15 | UNTESTED |
| FR-FIND-09 | Global search dialog | `/` or Cmd/Ctrl+K (toggle) or header; 150 ms debounce, limit 50, folder select, type chips, Files and Content groups with ranges, counts, indexing polling 1.5 s, coverage notice. Not filtered by "Changed since viewed". | components/search-dialog.tsx:25-252; components/app-shell.tsx:637-652 | search-coverage.test.ts (all 4) |
| FR-FIND-10 | Search result navigation | Content hit in code/text/json → `#L<line>`; md/mmd/docx → `hl`/`hll`; name hit opens the file. | components/app-shell.tsx:654-666 | UNTESTED |

## Web UI: changes and git views

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-CHANGES-01 | Seen tracking | Opening records a view; the version on screen is saved on leave (route change, hide, pagehide) via `/api/seen` (keepalive; digest over 64 KB); first view no banner; same text under a new mtime counts as seen. | hooks/use-change-tracker.ts:81-330; lib/seen-store.ts; components/changes/changes-context.tsx:77-230 | seen-store.test.ts (all 11); test_seen.py::test_commit_by_digest_match |
| FR-CHANGES-02 | Change banner | "Changed since your last visit (when)" with block/line counts, whitespace-only, size, too large; click jumps to first change. | components/changes/change-banner.tsx:17-262; components/changes/change-summary.tsx | diff.test.ts::summarizeChange…, ::lineChangeCounts…, ::onlyWhitespaceChanged |
| FR-CHANGES-03 | n / p navigation | Arrows or n/p (not typing) go to next/previous change; views without marks open Show changes. | components/changes/change-banner.tsx:26-38, 128-175, 215-228 | UNTESTED |
| FR-CHANGES-04 | Show changes diff | Unified line diff with word highlights, collapsed unchanged rows, "too different"/"No differences"; viewer stays mounted. | components/diff/diff-view.tsx:1-186; components/changes/change-banner.tsx:230-282 | diff.test.ts (diff tests) |
| FR-CHANGES-05 | Mark as seen | Accepts the current version, clears marks and dot, Undo toast. | components/changes/change-banner.tsx:253-256; hooks/use-change-tracker.ts:33-48 | UNTESTED |
| FR-CHANGES-06 | Line marks | Code/text/JSON green/amber line bars, red removal markers whose −N shows removed lines inline (≤500); >300 KB bars only. | lib/line-marks.ts; lib/code-marks-dom.ts; components/changes/use-line-marks.ts | line-marks.test.ts::lineMarks… (11); change-rules.test.ts::line marks… |
| FR-CHANGES-07 | What's new | Entry (count) or `w` swaps the tree for changed files newest first with lazy summaries; ✓ marks seen; Mark all with Undo; live; `w`/← returns. | components/changes/whats-new.tsx:37-448; components/file-tree.tsx:532-560, 850-906 | whats-new.test.ts (all 11) |
| FR-CHANGES-08 | New files | Files created after history began get a dot and "new file"; no banner. | lib/change-rules.ts; hooks/use-change-tracker.ts:93-150 | change-rules.test.ts::isNewSince |
| FR-CHANGES-09 | Rename carries history | Moves remap seen records, expanded folders and route. | components/app-shell.tsx:790-812; lib/change-rules.ts | change-rules.test.ts::remapPath |
| FR-CHANGES-10 | Cross-tab sync | `seen` events update dots, banners, lists; clear elsewhere resets the baseline. | hooks/use-change-tracker.ts:63-66, 155-195 | UNTESTED |
| FR-CHANGES-11 | Tracked kinds | docx via markdown; CSV and mermaid banner + diff only; hidden files not tracked. | lib/change-rules.ts; components/app-shell.tsx:137-141 | change-rules.test.ts::tracked kinds: docx through its markdown |
| FR-CHANGES-12 | Since last commit | With git: header toggle (amber dot when changed) shows banner/marks/diff vs HEAD; switch between viewed and commit; deleted files diff vs nothing. | components/git/git-context.tsx:89-172; components/file-header.tsx:194-224; components/changes/change-banner.tsx:61-100 | git.test.ts::gitDetail: per status; test_git.py::test_file_head_versions |
| FR-CHANGES-13 | Uncommitted tab | git status list with M/A/D/R/??/U, +/− lines, newest first, deleted last; refresh on change, focus, every 30 s. | components/git/uncommitted-source.tsx:9-60; components/git/git-context.tsx:31-88 | git.test.ts::uncommittedItems… (2); test_git.py::test_status_counts_and_kinds |
| FR-CHANGES-14 | Blame | Text ≤2 MB: hash, author, age per run; uncommitted tinted; 2,000 lines per Load more. | components/git/blame-view.tsx:12-164 | git.test.ts::blameGroups…, ::mergeBlame…, ::ageOf |

## Web UI: review basket

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-REVIEW-01 | Per-change buttons | Hover/focus/n-p on a change shows + and copy; `b` toggles, `c` copies for AI (with note). | components/review/basket-targets.tsx:13-301 | review-basket.test.ts::hunkFinder…, ::lineHunks…, ::markdownHunks… |
| FR-REVIEW-02 | Add all | Banner adds every change; What's new row adds a file's changes unopened. | components/review/basket-menu.tsx:145-162; components/changes/whats-new.tsx:148-175, 315-322 | UNTESTED |
| FR-REVIEW-03 | Basket panel | Items by file with location, note, remove, Clear (undo). | components/review/basket-menu.tsx:23-143; components/review/basket-context.tsx:44-207 | review-basket.test.ts::headingPath…, ::enclosingSymbols…, ::basketItem ids… |
| FR-REVIEW-04 | Copy for AI | One markdown prompt (numbered items, diff ≤60 lines, notes) and empties with Undo. | components/review/basket-menu.tsx:30-50; lib/review-basket.ts | review-basket.test.ts::buildPrompt…, ::clipLines…, ::diffBody… |
| FR-REVIEW-05 | Basket scope | md, docx, code, text (not JSON); follows git comparison; none in blame or diff; blue bar on in-basket changes; memory only. | components/review/basket-context.tsx:77-86, 157-197 | review-basket.test.ts::lineHunks agrees with lineMarks… |

## Web UI: hidden and protected files

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-HIDDEN-01 | Hidden files dialog | Groups Built-in, Dotfiles, Git-ignored, Hidden by you, Protected; eye per row and per group (dashed when mixed). | components/hidden-files-dialog.tsx:1-124, 340-1117 | hidden-items.test.ts::headerState…, ::hiddenLabel |
| FR-HIDDEN-02 | Group semantics | Hiding the Git-ignored or Dotfiles group covers future items; showing one keeps the rest; showing your own removes the rule. | components/hidden-files-dialog.tsx:839-900 | hidden-items.test.ts::isUserHidden… |
| FR-HIDDEN-03 | Row tree and keys | ARIA tree, roving tabindex, arrows/Home/End, lazy expand via `/api/hidden`, Space toggles, Enter opens. | components/hidden-files-dialog.tsx:125-336, 602-629 | UNTESTED |
| FR-HIDDEN-04 | Sticky rows, sub-groups, paging | Changed rows stay until close; >3 same-rule rows collapse; "Show N more"; counts to "10,000+"; first 5000 listed. | components/hidden-files-dialog.tsx:74, 381-465, 630-672, 1011 | hidden-items.test.ts::mergeSticky…, ::groupRules…, ::pageItems…, ::formatCount, ::partialMessage |
| FR-HIDDEN-05 | Hide a pattern | Adds rules; pattern rows list what they hide and can be removed. | components/hidden-files-dialog.tsx:1015-1056 | hidden-items.test.ts::patternRows… |
| FR-HIDDEN-06 | Ordered optimistic updates | Toggles apply at once, queue in order, roll back on error; other tabs via `hiding` SSE. | components/hidden-files-dialog.tsx:381-536; lib/hiding-api.ts; lib/api/query.ts (qsRepeat) | UNTESTED |
| FR-HIDDEN-07 | Right-click Hide | Any row (also read-only) → toast "Hidden X" with Undo. | components/hide-menu.tsx:1-60 | UNTESTED |
| FR-HIDDEN-08 | Hidden file notice | Opening a hidden file shows a note; no tracking, git views or basket; ignore-list files read-only. | components/protected-file.tsx:35-42; components/app-shell.tsx:137-141, 206; lib/editor-lang.ts (isEditable) | editor-lang.test.ts::ignore-list files are read-only…, ::git-ignored, user-hidden and dotfiles stay editable (notice and no tracking/git/basket UNTESTED) |
| FR-HIDDEN-09 | Protected reveal | "This file may contain secrets" with Show contents / Back; then read-only text, no download, PDF, print or copy for AI (session only). | components/protected-file.tsx:1-152; components/file-header.tsx:316-318; lib/reveal-confirmed.ts | name-rules.test.ts::built-in deny…; test_deny.py (server side); reveal-confirmed.test.ts::nothing is confirmed at first, ::confirming one path reveals only that path…; editor-lang.test.ts::protected files are read-only unless the server marks them editable… |
| FR-HIDDEN-10 | Protected `.env` edit | Edit only after Show contents; no history, no seen tracking. | components/app-shell.tsx:717-735, 855-858; components/edit/editor-pane.tsx:106 | test_env_edit.py (server side) |

## Web UI: file operations

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-OPS-01 | File actions menu | Header `…` (edit mode, not protected/ignore-list): New, Upload, Rename, Move, Duplicate, Copy path, History, Delete, Trash. | components/file-header.tsx:226-291, 466-471 | UNTESTED |
| FR-OPS-02 | Name dialog | Validates against server rules and folded collisions as you type; selects the stem; notes links are not rewritten; toasts. | components/edit/file-ops.tsx:72-100, 200-254, 315-413; lib/name-rules.ts; lib/file-ops-plan.ts (duplicateName) | name-rules.test.ts (2); test_edit_ops.py::test_mkdir_copy; file-ops-plan.test.ts::duplicate picks the first free 'copy' name…, ::duplicate gives up after 99 tries |
| FR-OPS-03 | Move dialog | Filterable destination list; into-itself refused; Undo ("Moved back"); open file and editor follow. | components/edit/file-ops.tsx:101-139, 256-284, 339-453 | test_edit_ops.py::test_history_follows_move (server side) |
| FR-OPS-04 | Delete to Trash | Confirm (warns on unsaved edits), Undo restores; open file goes to its folder. | components/edit/file-ops.tsx:172-199, 293-313; components/app-shell.tsx:813-824 | test_edit_ops.py::test_delete_restore_purge (server side) |
| FR-OPS-05 | Upload | Client-side name/extension check, rejected list, loading then "Uploaded N files". | components/edit/file-ops.tsx:140-171 | test_edit_ops.py::test_upload (server side) |
| FR-OPS-06 | Trash and activity sheet | Trash (restore, Restore to…, delete, Empty with confirm); Activity (audit, Move back). | components/edit/trash-sheet.tsx:29-274 | test_edit_ops.py::test_delete_restore_purge (server side) |
| FR-OPS-07 | Version history sheet | Versions with preview and diff; Restore (confirm); identical → "Nothing to restore". | components/edit/history-sheet.tsx:26-211 | test_edit_ops.py::test_save_atomic_conflict_history (server side) |
| FR-OPS-08 | Focus return | Dialogs and sheets return focus to their opener. | lib/return-focus.ts | UNTESTED |

## Web UI: print and PDF

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-PRINT-01 | Browser print | md/docx Print → `window.print()`; print CSS hides chrome and marks; code coloured in light, plain in dark; all virtual rows render. | components/file-header.tsx:463-467; app/globals.css; components/viewers/code-viewer.tsx:267; components/viewers/data-table.tsx:144 | UNTESTED |
| FR-PRINT-02 | PDF menu | md/mmd/docx (not protected): Download PDF, A4/Letter, Auto/Portrait/Landscape, TOC; saved as `ldv.pdf-options`; warnings from headers. | components/pdf-menu.tsx:1-172; lib/constants/storage-keys.ts (pdfOptions) | test_pdf.py::test_pdf_head_and_auto_orientation (server side); bridge.test.js::parsePdfRequest accepts the viewer's print page |
| FR-PRINT-03 | Print page | `/print?p=&paper=&orientation=&toc=`: light theme, cover, optional TOC, orientation for diagrams; sets `__PDF_READY__/__PDF_ERRORS__/__PDF_TITLE__/__PDF_ORIENTATION__`. | components/print-document.tsx:1-325; app/print/page.tsx | pdf.test.js::within…; test_pdf.py::test_pdf_end_to_end |

## Web UI: keyboard

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-KEYS-01 | Global shortcuts | `/` and Cmd/Ctrl+K search; Cmd/Ctrl+B sidebar; `w` What's new; `n`/`p`; `b`/`c` basket; single keys ignored while typing. | components/app-shell.tsx:637-652; components/ui/sidebar.tsx:95-105; components/file-tree.tsx:544-560; lib/keys.ts:2-6 | UNTESTED |
| FR-KEYS-02 | Back/forward keys | Desktop only: Cmd/Ctrl+[ and ]; text fields and modals keep the keys; repeats don't double-fire. | components/app-shell.tsx:744-778; lib/app-keys.ts:20-44 | app-keys.test.ts::Cmd/Ctrl+[ and ] go back and forward, ::other layouts: the physical key |
| FR-KEYS-03 | Desktop menu commands | `deltadeck:command` edit/done/back/forward (closed list); echo of a just-handled key dropped; ignored while a modal is open. | lib/app-keys.ts:5-13; components/app-shell.tsx:765-777; lib/find/keys.ts | app-keys.test.ts::menu commands come from a closed list, ::a menu command right after the same key is its echo; page-events.test.js::edit / go menu items dispatch deltadeck:command… |
| FR-KEYS-04 | Shortcut hints | Tooltips show platform labels. | lib/app-keys.ts:33-44; components/tooltip-button.tsx | app-keys.test.ts::shortcut labels per platform |

## Desktop app (Electron)

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-DESK-WIN-01 | Main window | One window 1280×860 (min 480×360), hidden until ready-to-show, title DeltaDeck, white background. | main.ts:33-45, 57, 62-64; window-state.ts:11 | E2E-dev (window reaches viewer URL); geometry UNTESTED |
| FR-DESK-WIN-02 | Window state save | Normal bounds + maximized saved to `window-state.json` 500 ms after move/resize and on close; not while minimized/fullscreen. | window-state.ts:26-41; main.ts:47 | UNTESTED |
| FR-DESK-WIN-03 | Window state restore | Non-finite or <400×300 → default; off-screen keeps size only; maximized restored. | window-state.ts:13-24; main.ts:34, 46 | UNTESTED |
| FR-DESK-WIN-04 | Dev icons | Unpackaged only: Linux window icon and macOS dock icon from build/icon.png. | main.ts:31, 43, 204-205 | UNTESTED |
| FR-DESK-WIN-05 | Show/focus | Recreates the window if closed, restores, shows, focuses (activate, second-instance, Open Folder, picker). | main.ts:67-73, 164, 183, 187 | UNTESTED |
| FR-DESK-WIN-06 | Unsaved prompt | Page beforeunload → native "Leave this page?" Leave/Stay (Stay default); skipped on a confirmed restart. | unload-prompt.ts; main.ts:61, 106-108 | unload-prompt.test.js::FR-DESK-WIN-06 |
| FR-DESK-WIN-07 | Quit on last window | Linux/Windows quit when all windows close; macOS keeps running. | main.ts:184-187 | UNTESTED |
| FR-DESK-LIFE-01 | Single instance | A second launch quits and focuses the first. | main.ts:180-183 | UNTESTED |
| FR-DESK-LIFE-02 | Clean quit | will-quit prevents once, stops the server, closes the bridge, `app.exit(0)`; SIGTERM leaves no Python child. | main.ts:28, 188-197 | E2E-dev (assertServerGone); E2E-pkg (SIGTERM quit ≤15 s) |
| FR-DESK-LIFE-03 | App name / userData | Name DeltaDeck; userData `<appData>/DeltaDeck` or absolute `DELTADECK_USER_DATA_DIR`. | main.ts:18-19; user-data.ts | user-data.test.js::FR-DESK-LIFE-03; E2E-dev, E2E-pkg |
| FR-DESK-LIFE-04 | Legacy profile migration | Missing `DeltaDeck` + existing `Local Docs Viewer` → renamed; on failure the old folder stays in use. | user-data.ts | user-data.test.js::FR-DESK-LIFE-04 (moved once; failed move keeps the old folder) |
| FR-DESK-LIFE-05 | About panel | Name, version, MIT License, homepage. | main.ts:202-203; menu.ts:7 | UNTESTED |
| FR-DESK-LIFE-06 | Startup sequence | Hardening before ready; then settings, session hardening, About, menu, bridge, server + window. | main.ts:20-21, 199-209 | E2E-dev, E2E-pkg |
| FR-DESK-MENU-01 | macOS app menu | About, Settings, Hide, Hide Others, Show All, Quit. | menu.ts:29-35 | UNTESTED |
| FR-DESK-MENU-02 | File menu | Open Folder… (CmdOrCtrl+O) dispatches `deltadeck:pick-folder`; Close (mac) or Settings/Quit (Linux). | menu.ts:36-43; main.ts:163-166; page-events.ts:5, 17-19 | page-events.test.js::open folder dispatches its plain event; E2E-dev (one pick at 1200 and 600 px) |
| FR-DESK-MENU-03 | Edit menu roles | Undo, Redo, Cut, Copy, Paste (+ platform extras). | menu.ts:44-51 | UNTESTED |
| FR-DESK-MENU-04 | Find items | Find… / Find Next / Find Previous dispatch `deltadeck:find` open/next/prev. | menu.ts:52-54; main.ts:168-170; page-events.ts:6-25 | page-events.test.js::find menu items dispatch deltadeck:find with their action |
| FR-DESK-MENU-05 | Edit File / Done Editing | CmdOrCtrl+I → `edit`; Done → `done` with no accelerator (Esc stays in the page). | menu.ts:56-59; main.ts:172-178 | page-events.test.js::edit / go menu items dispatch deltadeck:command… |
| FR-DESK-MENU-06 | View menu | Reload, Force Reload, DevTools (unpackaged), zoom, fullscreen. | menu.ts:62-70 | UNTESTED |
| FR-DESK-MENU-07 | Go menu | Back (CmdOrCtrl+[) / Forward (CmdOrCtrl+]). | menu.ts:71-77 | page-events.test.js::edit / go menu items… |
| FR-DESK-MENU-08 | Window menu | Standard role. | menu.ts:78 | UNTESTED |
| FR-DESK-MENU-09 | Help menu | Show Logs (reveal server.log or logs folder), Open Data Folder (creates 0700), Project Homepage; About off-mac. | menu.ts:79-88; main.ts:84-87, 156-160 | UNTESTED |
| FR-DESK-MENU-10 | Menu rebuilt | After every Allow-editing decision so the checkbox matches (incl. Cancel). | main.ts:148, 152-174 | UNTESTED |
| FR-DESK-SET-01 | Allow editing | Checkbox → confirm dialog (on/off texts, unsaved edits lost) Restart / Cancel; Restart saves and relaunches. | main.ts:136-150; menu.ts:24-27 | server-process.test.js::FR-DESK-SRV-03 / -04 / FR-DESK-SET-04 (allowEdit false → `--read-only`); the confirm dialog and relaunch UNTESTED |
| FR-DESK-SET-02 | settings.json | `{allowEdit, port}`; allowEdit true unless explicitly false; port integer 1024-65535 else null. | settings.ts:8-13, 36-44 | settings.test.js::FR-DESK-SET-02 |
| FR-DESK-SET-03 | Atomic JSON files | Settings and window state written via pid tmp (0600) + rename; errors logged; missing/corrupt → defaults. | settings.ts:15-34 | settings.test.js::FR-DESK-SET-03 (settings; window-state.json UNTESTED) |
| FR-DESK-SET-04 | allowEdit → `--read-only` | allowEdit false starts the server with `--read-only`. | server-process.ts:101; main.ts:93 | server-process.test.js::FR-DESK-SRV-03 / -04 / FR-DESK-SET-04 |
| FR-DESK-SRV-01 | Stable port | Last saved port if exclusively bindable on 127.0.0.1, else OS port saved back, so origin and localStorage stay stable. | server-process.ts:23-40; main.ts:89-97 | server-process.test.js::FR-DESK-SRV-01 (freePort; saving the port back UNTESTED) |
| FR-DESK-SRV-02 | Server command | Packaged: `resources/server/deltadeck-server/deltadeck-server`. Dev: `uv run --project <repo> deltadeck` with extra PATH dirs. | server-process.ts:18, 42-52 | E2E-pkg; E2E-dev |
| FR-DESK-SRV-03 | Server argv | `--desktop --port P --ui-dir … --data-dir <userData>/data` (0700), `--read-only` when off. | server-process.ts:21, 54, 98-101 | server-process.test.js::FR-DESK-SRV-03 / -04 / FR-DESK-SET-04; E2E-dev, E2E-pkg (pgrep data-dir) |
| FR-DESK-SRV-04 | Server env | Sets `DELTADECK_DESKTOP=1`, bridge URL/token, `PYTHONUNBUFFERED=1`; removes `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS`, and ROOT/PORT/DATA_DIR/ALLOW_EDIT/LOCK_ROOT under both prefixes. | server-process.ts:104-110 | server-process.test.js::FR-DESK-SRV-03 / -04 / FR-DESK-SET-04 |
| FR-DESK-SRV-05 | Ready handshake | Resolves on `DELTADECK_READY` with matching port; rejects after 30 s, spawn error or early exit; line buffer ≤64 KB. | server-process.ts:12, 16, 96-157 | server-process.test.js::FR-DESK-SRV-05 / -09 (early exit); E2E-dev, E2E-pkg |
| FR-DESK-SRV-06 | Stop escalation | End stdin, 5 s, SIGTERM, 2 s, SIGKILL, 2 s; stdin kept open for life; EPIPE ignored. | server-process.ts:13-14, 112-115, 159-175 | E2E-dev, E2E-pkg (assertServerGone) |
| FR-DESK-SRV-07 | Server log | `<userData>/logs/server.log` (append 0600), rotated to `.1` over 5 MB at start; start/exit markers; stderr is the fd; stdout copied. | server-process.ts:15, 19-20, 56-81, 102-103, 126-151 | server-process.test.js::FR-DESK-SRV-03 / -04 / FR-DESK-SET-04 (markers, 0600; rotation UNTESTED); E2E-pkg (reads server.log) |
| FR-DESK-SRV-08 | Launch failure dialog | Message + log path, Retry / Show Logs / Quit. | main.ts:99-129 | UNTESTED |
| FR-DESK-SRV-09 | Unexpected exit | "The viewer server stopped unexpectedly." with code/signal, Restart / Show Logs / Quit. | main.ts:94, 131-134; server-process.ts:150-155 | server-process.test.js::FR-DESK-SRV-05 / -09 (onExit with the code); the dialog UNTESTED |
| FR-DESK-SRV-10 | Relaunch reuses window | Stops old, starts new, reloads the window at the new URL without the unload prompt. | main.ts:100-116 | UNTESTED |
| FR-DESK-PY-09 | UI adapts to desktop | `desktop:true` in config; Cmd/Ctrl+[ ] only in desktop; desktop shortcut labels; coverage hint without CLI flags. | app.py:144; web/src/lib/app-keys.ts:35-42; web/src/lib/search-coverage.ts:18-25 | app-keys.test.ts::shortcut labels per platform; search-coverage.test.ts |
| FR-DESK-BRG-01 | Bridge server | 127.0.0.1, OS port, 64-hex token checked in constant time. | bridge.ts:16-20, 93-102, 144-150 | bridge.test.js::bridge refuses bad requests |
| FR-DESK-BRG-02 | Bridge refusals | Wrong Host 403, non-POST 405, bad token 401, any Origin 403, non-JSON 415, other paths 404, bad JSON 400, >1 MB 413 (declared or streamed); no-store, nosniff. | bridge.ts:12, 30-54, 104-121 | bridge.test.js::bridge refuses bad requests |
| FR-DESK-BRG-03 | Bridge `/pick` | One dialog at a time (409); prompt ≤200 chars, default "Choose a folder"; `{path}`. | bridge.ts:97, 122-131 | bridge.test.js::bridge refuses bad requests |
| FR-DESK-BRG-04 | Native folder dialog | Focuses the window, sheet on the main window, openDirectory + createDirectory; cancel null. | main.ts:75-82, 207 | E2E-dev (stubbed dialog) |
| FR-DESK-BRG-05 | `/pdf` validation | http, viewer origin, path `/print`, no credentials; paper a4/letter; orientation portrait/landscape/auto; string templates; margins 0-100 mm; timeouts 100-300000 ms. | bridge.ts:13-14, 56-91, 132 | bridge.test.js::bridge refuses bad requests, ::parsePdfRequest accepts the viewer's print page |
| FR-DESK-BRG-06 | Bridge timeouts | requestTimeout 0, headersTimeout 10 s, keepAlive 5 s; unexpected error → 500 or socket destroyed. | bridge.ts:135-143 | UNTESTED |
| FR-DESK-PDF-01 | PDF render window | Hidden offscreen sandboxed 900×1200 window, in-memory partition `deltadeck-pdf`, no plugins/devtools, muted. | pdf.ts:33, 48-56, 67-80 | E2E-dev, E2E-pkg (`%PDF-` >10 KB) |
| FR-DESK-PDF-02 | PDF job queue | One at a time; a failure does not block later jobs. | pdf.ts:58-65 | E2E-dev (hung render then real exports) |
| FR-DESK-PDF-03 | Print page load check | Non-200 → 503 "print page unavailable…"; nav timeout 504. | pdf.ts:89-101 | UNTESTED |
| FR-DESK-PDF-04 | Ready protocol | Polls `__PDF_READY__` every 100 ms (timeout 504); fatal error 502; title and auto orientation from the page. | pdf.ts:103-122 | E2E-dev, E2E-pkg |
| FR-DESK-PDF-05 | printToPDF options | Paper, landscape, background, CSS page size, mm→in margins, header/footer, outline, tagged. | pdf.ts:123-137 | E2E-dev, E2E-pkg |
| FR-DESK-PDF-06 | Hung renderer | Every await raced against nav + ready + 30 s; hung renderer crashed → 504; window destroyed, storage cleared (≤5 s); shorter than Python's deadline. | pdf.ts:37-47, 81-87, 144-149 | pdf.test.js::within: settles, times out, never leaks; E2E-dev (hung page 504 <15 s) |
| FR-DESK-PDF-07 | Generic PDF failure | 500 "PDF export failed: <Name>: <first line ≤300>". | pdf.ts:138-143 | UNTESTED |
| FR-DESK-PDF-08 | Inline PDF viewing | Main window and same-origin popups enable plugins; chrome-extension:/chrome: allowed in the main session. | main.ts:44; security.ts:66-68, 103-109 | security.test.js::FR-DESK-SEC-08 / -09 / FR-DESK-PDF-08 (popup plugins), ::FR-DESK-SEC-05 (PDF-viewer schemes); main window prefs UNTESTED |
| FR-DESK-SEC-01 | webPreferences | sandbox, contextIsolation, no node integration (frames, workers), webSecurity, no insecure content, no webview, no drag-drop navigation, safeDialogs, no preload. | security.ts:36-49; main.ts:44; pdf.ts:74 | E2E-dev (webPreferences, `require` undefined) |
| FR-DESK-SEC-02 | Sandbox, no remote debugging | `app.enableSandbox()`; `--remote-debugging-*` exits 1 except unpackaged with `DELTADECK_E2E=1`. | security.ts:51-61 | security.test.js::FR-DESK-SEC-02 |
| FR-DESK-SEC-03 | Loopback-only DNS | `MAP * ~NOTFOUND , EXCLUDE 127.0.0.1`. | security.ts:62-63 | security.test.js::FR-DESK-SEC-03 |
| FR-DESK-SEC-04 | Permission lockdown | All denied except clipboard-sanitized-write from the viewer in the main session; devices and USB denied. | security.ts:75-81 | security.test.js::FR-DESK-SEC-04 |
| FR-DESK-SEC-05 | Request filtering | Non-viewer requests cancelled and logged except data:/blob: (+ chrome-extension:, chrome:, devtools: in main); all blocked before the origin is set. | security.ts:9, 66-92 | security.test.js::FR-DESK-SEC-05 |
| FR-DESK-SEC-06 | Downloads | Viewer-origin downloads use the save dialog (Downloads); others and all PDF-session downloads cancelled. | security.ts:93-100 | security.test.js::FR-DESK-SEC-06 |
| FR-DESK-SEC-07 | Navigation limits | Cross-origin navigation prevented, http/https/mailto opened externally (never from PDF windows); cross-origin redirects and webviews blocked. | security.ts:26-34, 115-127 | security.test.js::FR-DESK-SEC-07 |
| FR-DESK-SEC-08 | Popups | Viewer-origin popups locked down 1000×800; http/https/mailto external; else denied; PDF windows deny all. | security.ts:103-113, 128-133 | security.test.js::FR-DESK-SEC-08 / -09 / FR-DESK-PDF-08 |
| FR-DESK-SEC-09 | DevTools dev-only | Only unpackaged; never in the PDF window. | main.ts:44; security.ts:108; menu.ts:23, 66; pdf.ts:74 | security.test.js::FR-DESK-SEC-08 / -09 (popups); main and PDF window prefs UNTESTED |
| FR-DESK-SEC-10 | Closed menu-to-page surface | Fixed one-line scripts dispatch events with details from closed lists; anything else throws. | page-events.ts:1-31 | page-events.test.js::anything else is refused…, ::any other command is refused… |
| FR-DESK-SEC-11 | Same-origin rule | Scheme, host, port; ws→http, wss→https; empty/unparsable not same. | security.ts:14-24 | bridge.test.js::bridge refuses bad requests (via parsePdfRequest) |
| FR-DESK-SEC-12 | Electron fuses | RunAsNode, NODE_OPTIONS, inspect off; asar integrity and OnlyLoadAppFromAsar on; no extra file: privileges. | desktop/scripts/after-pack.js:8-17, 45 | fuses.test.js::FR-DESK-SEC-12 (the config afterPack flips); E2E-pkg (indirect) |
| FR-DESK-NAV-01 | Mouse buttons and swipe | Mouse back/forward (Windows/Linux) and three-finger swipe (macOS) run back/forward. | main.ts:48-56 | UNTESTED |
| FR-DESK-NAV-02 | Page listeners | Always-mounted `MenuFolderPick` handles `deltadeck:pick-folder` (one dialog per click, works with the sidebar sheet unmounted); find controller and editor handle `deltadeck:find`; app-shell handles `deltadeck:command`. | web/src/components/root-switcher.tsx:27-28, 119-138; web/src/components/find/find-controller.tsx:122-125; web/src/components/edit/code-editor.tsx:562-565; web/src/components/app-shell.tsx:735-776 | E2E-dev (Open Folder once at 1200/600 px); page-events.test.js::open folder dispatches its plain event |

## Distribution and CI

| ID | Feature | Behaviour | Code | Tests |
|---|---|---|---|---|
| FR-DIST-PKG-01 | electron-builder base | appId `io.github.dharmen8980.deltadeck`, asar, only `dist/**/*.js` + package.json; extraResources server and web/out; `deltadeck-${version}-${os}-${arch}`; publish null; npmRebuild false. | desktop/electron-builder.yml:1-24 | CI desktop-release + E2E-pkg |
| FR-DIST-PKG-02 | macOS dmg | dmg per arch, min macOS 12, no Developer ID, no hardened runtime, folder-usage strings. | desktop/electron-builder.yml:25-38 | CI desktop-release (macos-15, macos-15-intel) |
| FR-DIST-PKG-03 | Linux AppImage + deb | executable `deltadeck`, syncDesktopName (WM_CLASS), deb dependency list. | desktop/electron-builder.yml:39-49; desktop/package.json:36 | CI desktop-release (ubuntu-22.04) |
| FR-DIST-PKG-04 | macOS ad-hoc signing | afterPack signs server Mach-O libs (batches of 200), server exe, app `--deep`, then verifies. | desktop/scripts/after-pack.js:19-56 | CI desktop-release mac + E2E-pkg |
| FR-DIST-PKG-05 | `npm run dist` | Host OS only, host arch; web build unless `DELTADECK_SKIP_WEB`; server unless `DELTADECK_SKIP_SERVER`; tsc; electron-builder; telemetry off. | desktop/scripts/dist.mjs:1-29 | CI desktop-release |
| FR-DIST-PKG-06 | Frozen server | PyInstaller onedir from `__main__.py` with uv CPython 3.13 (`--no-dev --group build --locked`); collects deltadeck/uvicorn/mammoth; excludes playwright etc.; fails if playwright present; runs `--self-check`. | desktop/scripts/build-server.sh:1-45; pyproject.toml:46-51 | CI desktop-release |
| FR-DIST-PKG-08 | `python -m deltadeck` | Same as the console script; absolute import; PyInstaller entry. | server/deltadeck/\_\_main\_\_.py:1-6 | CI via frozen binary (E2E-pkg) |
| FR-DIST-PKG-09 | Icon generation | `npm run icon` renders icon.svg to 1024×1024 icon.png. | desktop/scripts/make-icon.js:1-22 | UNTESTED |
| FR-DIST-PKG-10 | Desktop npm scripts | build, typecheck, start, test, e2e, e2e:packaged. | desktop/package.json:11-25 | CI desktop-release |
| FR-DIST-E2E-01 | Smoke harness | Seeds a temp folder and profile; dev drives the window and API; packaged checks log, frozen child, API, state.json, SIGTERM quit; both assert no Python child. | desktop/e2e/smoke.mjs:1-245 | self |
| FR-DIST-PYPI-01 | PyPI package | `deltadeck` console script `deltadeck.cli:main`, Python ≥3.13, runtime deps, MIT. | pyproject.toml:1-43 | CI pypi-release |
| FR-DIST-PYPI-02 | UI in wheel | Hatch hook includes web/out as `deltadeck/ui`; fails without index.html; editable installs skip. | hatch_build.py:1-20; pyproject.toml:60-67 | CI pypi-release |
| FR-DIST-PYPI-03 | sdist contents | server/deltadeck, hatch_build.py, README, LICENSE, pyproject, built web/out. | pyproject.toml:69-74 | UNTESTED |
| FR-DIST-CI-01 | Desktop release build | v* tags and dispatch; macos-15, macos-15-intel, ubuntu-22.04; runs Python, desktop and web tests, dist, packaged smoke, uploads artifacts. | .github/workflows/desktop-release.yml:1-92 | n/a (CI) |
| FR-DIST-CI-02 | Release draft | Tag: SHA256SUMS.txt and a draft release with the artifacts. | .github/workflows/desktop-release.yml:94-116 | n/a (CI) |
| FR-DIST-CI-03 | PyPI release | Tag = pyproject = `__version__`; build UI, uv build, smoke the wheel; trusted publishing on tags. | .github/workflows/pypi-release.yml:1-96 | n/a (CI) |
| FR-DIST-CI-04 | CI supply chain | SHA-pinned actions, Dependabot, no caches, no persisted credentials, least permissions. | .github/workflows/*.yml; .github/dependabot.yml | n/a (CI) |
| FR-DIST-CI-05 | Version sync | pyproject.toml, `__init__.py`, desktop/package.json (overwritten from the tag); 0.2.9 in all three. | pyproject.toml:3; server/deltadeck/\_\_init\_\_.py:3; desktop/package.json:4 | CI pypi-release tag check; desktop/package.json UNTESTED |
| FR-DIST-INST-01 | install.sh CLI | no flag, `--version`, `--build`, `--uninstall`, `-h`; unknown option error; all in `main()`, stdin /dev/null, `set -euo pipefail`. | install.sh:1-51, 99-105, 389-426 | test_installer.py::test_help_and_bad_options (`--build` UNTESTED) |
| FR-DIST-INST-02 | Platform detection | macOS arm64/x86_64 (Rosetta = arm64); Linux x86_64 only; Windows refused. | install.sh:64-92 | test_installer.py::test_unsupported_platforms_refused (faked `uname`; macOS arch and Rosetta UNTESTED) |
| FR-DIST-INST-03 | Verified download | latest or `--version` tag (`DELTADECK_RELEASE_BASE`); SHA256SUMS.txt; 3 retries; mismatch aborts before install. | install.sh:94-166 | test_installer.py::test_verified_download_installs, ::test_binary_mode_checksum_line_accepted, ::test_checksum_mismatch_installs_nothing, ::test_missing_sums_or_asset_aborts (file:// release, retries UNTESTED) |
| FR-DIST-INST-04 | macOS install | Mount read-only, quit running copy (≤15 s), ditto to `.new` then swap into `~/Applications`, remove quarantine, warn on other copies, open unless `DELTADECK_NO_OPEN`. | install.sh:168-233 | UNTESTED |
| FR-DIST-INST-05 | Linux install | AppImage to `~/.local/bin/deltadeck` via temp, icon, `.desktop` with StartupWMClass, PATH/FUSE warnings. | install.sh:248-298 | test_installer.py::test_verified_download_installs (binary, `.desktop`; icon and warnings UNTESTED) |
| FR-DIST-INST-06 | Uninstall | Removes the app (and Linux desktop entry/icon), keeps user data and says where. | install.sh:235-246, 300-314 | test_installer.py::test_uninstall_keeps_user_data (Linux; macOS UNTESTED) |
| FR-DIST-INST-07 | `--build` from source | Checks git, Node ≥23.6, uv; clones/fetches `~/.deltadeck/src`; dist; installs the result. | install.sh:316-385 | UNTESTED |
| FR-DIST-INST-08 | Cleanup | EXIT trap detaches the dmg and removes temps; INT/TERM exit 130. | install.sh:53-62, 417-419 | test_installer.py::test_verified_download_installs, ::test_checksum_mismatch_installs_nothing (temp dir removed; dmg detach and INT/TERM UNTESTED) |
| FR-DIST-SITE-01 | Marketing site | `site/` static Next.js export for deltadeck.dev (Vercel, @vercel/analytics). | site/next.config.ts:3-5; site/package.json:8-14 | UNTESTED |

## Retired IDs

Merged while building this list; do not reuse.

| ID | Merged into |
|---|---|
| FR-UI-27 (desktop Open Folder listener) | FR-DESK-NAV-02 |
| FR-DESK-PY-01 (desktop flag) | FR-CLI-02, FR-CLI-04 |
| FR-DESK-PY-02 (bridge env validation) | FR-CLI-06 |
| FR-DESK-PY-03, FR-DESK-PY-04 (ready line, stdin watchdog) | FR-CLI-08 |
| FR-DESK-PY-05, -06, -08 (bridge picker, PDF, HTTP client) | FR-CLI-09 |
| FR-DESK-PY-07 (no Playwright in desktop mode) | FR-CLI-08 |
| FR-DESK-NAV-03 (in-page shortcuts) | FR-EDITOR-01, FR-KEYS-02 |
| FR-DIST-PKG-07 (`--self-check`) | FR-CLI-07 |
| FR-DIST-PYPI-04, -05 (UI dir, data dir) | FR-CLI-05 |

## Coverage gaps

UNTESTED rows (and rows tested only in part), by what a silent regression would
cost. Rows marked "(server side)" above are not listed: the endpoint is pinned,
the UI wiring is not. Before refactoring an area below, add a test or check it
by hand.

**High: security, data loss, editing**

- Web rendering safety: FR-VIEW-MD-01, FR-VIEW-MD-04 and FR-VIEW-MMD-02 are
  now pinned at the pipeline and URL-policy level; still untested are the
  rendered image placeholder and the mermaid SVG scrub (needs a DOM).
- Unsaved edits: FR-EDITOR-09 (the Save / Discard / Cancel prompt and
  beforeunload; the navigation guard is tested), FR-EDITOR-06 (deleted while
  editing), FR-EDITOR-07 (indicator and save dialog; the JSON check is tested),
  FR-EDITOR-12 (upload and insertion; asset naming is tested), FR-EDITOR-13,
  FR-EDITOR-14 (own saves seen).
- File operations UI: FR-OPS-01, FR-OPS-08, FR-TREE-11, FR-TREE-13 (drag
  events and confirm; the move plan is tested), FR-HIDDEN-08 (notice; the
  read-only rule is tested).
- Desktop hardening: FR-DESK-SEC-02 to -08 and -12 are pinned with a fake
  `electron` module (the fuses through the afterPack config, not a packaged
  binary); still untested are the main and PDF window prefs (FR-DESK-SEC-09,
  FR-DESK-PDF-08 main window) and FR-DESK-BRG-06 (bridge timeouts).
- Desktop settings and data: FR-DESK-SET-01 (the confirm dialog and relaunch;
  its `--read-only` effect is tested), FR-DESK-LIFE-01 (single instance).
- Server: FR-CLI-07 (`--self-check`, CI only).
- Installer: FR-DIST-INST-04 (macOS app swap) and the macOS uninstall
  (FR-DIST-INST-06) need `hdiutil`/`ditto`; the Linux path is tested with a
  faked `uname`.

**Medium**

- FR-API-05 (missing UI 503), FR-CLI-01 (bind and uvicorn options, partial),
  FR-CLI-04 (`DELTADECK_CHROME`).
- Desktop lifecycle and UI: FR-DESK-SRV-01 (saving the port back), -08, -09
  (dialog), -10,
  FR-DESK-PDF-03, -07, FR-DESK-WIN-02, -03, -05, -07, FR-DESK-MENU-09, -10,
  FR-DESK-NAV-01, FR-DIST-CI-05 (desktop version), FR-DIST-PYPI-03,
  FR-DIST-INST-02 (macOS arch), -05 (icon, warnings), -07.
- Live and navigation: FR-UI-01, FR-UI-07, FR-UI-20, FR-UI-21, FR-UI-25,
  FR-UI-30, FR-CHANGES-03, FR-CHANGES-05, FR-CHANGES-10, FR-FIND-07,
  FR-FIND-10, FR-KEYS-01.
- Viewers: FR-VIEW-TEXT-01, -02, FR-VIEW-CODE-04, -05, FR-VIEW-JSON-01,
  -02, FR-VIEW-XLSX-01, FR-VIEW-CSV-03, FR-VIEW-MD-02, -03, -05, -06,
  FR-VIEW-MMD-01, FR-HIDDEN-03, FR-HIDDEN-06, FR-HIDDEN-07, FR-REVIEW-02,
  FR-PRINT-01, FR-EDITOR-02, -03, -11, -15.

**Low**

- Shell chrome: FR-UI-05, -08, -09, -11, -15, -18, -19, -22, -23,
  FR-TREE-01, -03, -04, -05, -06, -10, -12, -15, -16, -17.
- Viewers: FR-VIEW-MD-07, FR-VIEW-TOC-01, FR-VIEW-SVG-01, -02,
  FR-VIEW-TEXT-03, FR-VIEW-CSV-06, FR-VIEW-PDF-01, FR-VIEW-IMG-01,
  FR-VIEW-BIN-01, FR-FIND-08.
- Desktop cosmetics: FR-DESK-WIN-01 (geometry), -04, FR-DESK-LIFE-05,
  FR-DESK-MENU-01, -03, -06, -08, FR-DIST-PKG-09, FR-DIST-SITE-01.

**Docs mismatch (fixed):** [Changes](../changes.md) said "Changed since
viewed" also filters search results; `search-dialog.tsx` never reads it. The
doc now says it applies to the tree, Recently changed and the Filter files...
matches, not the search dialog (FR-TREE-08, FR-FIND-09).
