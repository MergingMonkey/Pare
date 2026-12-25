---
"@paretools/git": patch
---

Compact `git/show` blob extraction and `git/status` outputs when `compact !== false` (#19, #20):

- `show`: passes `GitShowSchema` + `{ alwaysCompact: true }` to `compactDualOutput` across all 3 paths. Preserves text blob content (Gap #926) while truncating oversized blobs with `truncateStream` (`fileContentTruncated`, `fileContentTotalLines`, `objectSize`). Detects binary blobs (NUL byte) and omits corrupt raw bytes in compact mode (`binary: true`; raw preserved on `compact: false`). Detects symlink blobs (`ls-tree` mode `120000`, `isSymlink: true`).
- `status`: adds `compact: compactInput` and routes both `porcelainVersion: "v1"` and `"v2"` through `compactDualOutput` with `GitStatusSchema` + `{ alwaysCompact: true }`. Omits empty `staged`/`modified`/`deleted`/`untracked`/`conflicts` arrays and default `porcelainVersion: "v1"` (keeps `"v2"`), always preserving `clean` and every non-empty state array untruncated. Null-guards `formatStatus` for optional arrays.
