---
"@paretools/git": minor
---

Compact `git/show` and `git/status` outputs when `compact !== false` (#19, #20):

- `show`: passes `GitShowSchema` + `{ alwaysCompact: true }` to `compactDualOutput` across all 3 paths. Preserves text blob content (Gap #926) while truncating oversized blobs with `truncateStream` (`fileContentTruncated`, `fileContentTotalLines`, `objectSize`). Preserves multi-line `tree` listings and `tag` messages (bounded by `truncateStream`) instead of chopping to line 1. Detects binary blobs (NUL byte) and omits corrupt raw bytes in compact mode (`binary: true`; raw preserved on `compact: false`). Detects symlink blobs via `git ls-tree [--full-tree] <ref> -- <file>` (mode `120000`, `isSymlink: true`), passing `--full-tree` for repo-root paths so subdirectory `cwd` matches `git show <ref>:<file>`.
- `status`: adds `compact: compactInput` and routes both `porcelainVersion: "v1"` and `"v2"` through `compactDualOutput` with `GitStatusSchema` + `{ alwaysCompact: true }`. Omits empty `staged`/`modified`/`deleted`/`untracked`/`conflicts` arrays and default `porcelainVersion: "v1"` (keeps `"v2"`), always preserving `clean` and every non-empty state array untruncated. Null-guards `formatStatus` for optional arrays.

**Breaking / Migration note:** Default `status` output (`compact` omitted or `true`) omits empty file arrays (`staged`, `modified`, `deleted`, `untracked`, `conflicts`), and default `show` output bounds large blobs and omits binary raw bytes. Callers expecting all 5 arrays on `status` or full untruncated/binary payloads on `show` should pass `compact: false`.
