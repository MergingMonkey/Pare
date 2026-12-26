---
"@paretools/git": minor
---

Compact `blame`, `diff`, `log`, and `branch` outputs unconditionally when `compact !== false` using `alwaysCompact` (#10, #11, #13, #14):

- `blame`: omits per-line content/email, shortens hashes collision-safely (>=8 chars), retains author and `YYYY-MM-DD` date, and compresses line numbers to range strings (`"1-42,50-88"`).
- `diff`: emits compact strings for `full=false` preserving status (`A`/`M`/`D`/`R`/`C`), `old -> new` on renames/copies, and `[binary]`. For `full=true && compact !== false` (both `atomicFull` and two-pass paths), omits lockfile patches by default (unless explicitly targeted via `file`/`files`, including parent directory prefixes, or `compact: false`) with `patchOmitted`/`omittedLockfiles` metadata and notices, and enforces per-file (16 KiB) and total (64 KiB) patch budgets with `patchTruncated`/`chunksTruncated`. Hand-maintained files like `CHANGELOG.md` are **not** excluded.
- `log`: emits compact string arrays preserving git's `%h` length and refs; full mode emits `body` without duplicating `subject` in `fullMessage` (which remains optional/deprecated in schema).
- `branch`: always compacts branch listings when `compact !== false` and `mergedInto` is unset, preserving `merged`/`unmerged` safe-delete metadata when `mergedInto` is provided.

**Breaking / Migration note:** Default outputs (`compact` omitted or `true`) now always return compact shapes rather than gating on raw CLI token length (`blame.commits[].lines` is a range string; `diff.files` and `log.commits` are string arrays; `parseLog` emits `body` instead of `fullMessage`). Callers requiring the previous full structured objects or untruncated lockfile/large patches should pass `compact: false`.
