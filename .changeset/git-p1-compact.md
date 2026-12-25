---
"@paretools/git": patch
---

Compact `blame`, `diff`, `log`, and `branch` outputs unconditionally when `compact !== false` using `alwaysCompact` (#10, #11, #13, #14):

- `blame`: omits per-line content/email, shortens hashes collision-safely (>=8 chars), retains author and `YYYY-MM-DD` date, and compresses line numbers to range strings (`"1-42,50-88"`).
- `diff`: emits compact strings for `full=false` preserving status (`A`/`M`/`D`/`R`/`C`), `old -> new` on renames/copies, and `[binary]`. For `full=true && compact !== false` (both `atomicFull` and two-pass paths), omits lockfile/generated patches by default (unless explicitly targeted via `file`/`files` or `compact: false`) with `patchOmitted`/`omittedLockfiles` metadata and notices, and enforces per-file (16 KiB) and total (64 KiB) patch budgets with `patchTruncated`/`chunksTruncated`.
- `log`: emits compact string arrays preserving git's `%h` length and refs; full mode emits `body` without duplicating `subject` in `fullMessage`.
- `branch`: always compacts branch listings when `compact !== false` and `mergedInto` is unset, preserving `merged`/`unmerged` safe-delete metadata when `mergedInto` is provided.
