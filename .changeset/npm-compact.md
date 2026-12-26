---
"@paretools/npm": minor
---

Compact outputs and stream truncation across `@paretools/npm` tools (`#12`, `#16`, `#17`, `#18`):

- **`run` / `test` (#12):** Add `compact` input (default `true`) and apply `compactStreamFields` with `CompactStreamSchemaFields` truncation metadata (`stdoutTruncated`, `stderrTruncated`, `stdoutTotalLines`, `stderrTotalLines`) while computing `testResults` on full raw streams before truncation and surfacing truncation markers in formatted text.
- **`list` / `info` / `search` (#16):** Pass registered output schemas and `{ alwaysCompact: true }` to `compactDualOutput` so existing compact mappers always run when `compact !== false`.
- **`audit` / `outdated` (#17):** Add `compact` input (default `true`). `audit` computes full severity `summary` counts across all parsed findings before sorting by severity (`critical` → `high` → `moderate` → `low` → `info`) and capping at 20 entries with `vulnerabilitiesTruncated`/`omittedVulnerabilityCount`; each entry retains `name`, `severity`, `fixAvailable`, `range`, and `cve` (or `url` + concise `title` capped at 80 chars when `cve` is absent), preserving all `#1024` error guards. `outdated` emits compact `"pkg: current → wanted (latest)"` strings with `count` in compact mode while preserving full entry objects on `compact: false` and all `#1024` failure guards.
- **`nvm` (#18):** Fix pre-existing schema mismatch by unifying `NvmResultSchema` into a single flat object covering all 5 actions (`list`, `current`, `ls-remote`, `exec`, `version`) plus `CompactStreamSchemaFields`, add `compact` input (default `true`), apply `compactStreamFields` on `exec`, and emit compact version strings on `ls-remote`.

**Breaking / Migration note:** Default tool responses are now compact (`compact: true`): `run`/`test`/`nvm exec` omit empty `stdout`/`stderr` and truncate long streams; `list`/`info`/`search` unconditionally apply their compact shapes; `audit` returns `summary` plus up to 20 prioritized vulnerabilities; `outdated` returns `string[]` + `count`; and `nvm ls-remote` returns `string[]`. Pass `compact: false` on any call to opt back into the full lossless response schema.
