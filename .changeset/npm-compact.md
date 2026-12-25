---
"@paretools/npm": patch
---

Compact outputs and stream truncation across `@paretools/npm` tools:

- **`run` / `test` (#12):** Add `compact` input (default `true`) and apply `compactStreamFields` with `CompactStreamSchemaFields` truncation metadata (`stdoutTruncated`, `stderrTruncated`, `stdoutTotalLines`, `stderrTotalLines`) while computing `testResults` on full raw streams before truncation and surfacing truncation markers in formatted text.
- **`list` / `info` / `search` (#16):** Pass registered output schemas and `{ alwaysCompact: true }` to `compactDualOutput` so existing compact mappers run whenever `compact !== false`.
- **`audit` / `outdated` (#17):** Add `compact` input (default `true`). `audit` computes full severity `summary` counts across all parsed findings before sorting by severity (`critical` → `high` → `moderate` → `low` → `info`) and capping at 20 entries with `vulnerabilitiesTruncated`/`omittedVulnerabilityCount`, preserving all `#1024` error guards. `outdated` emits compact `"pkg: current → wanted (latest)"` strings with `count` in compact mode while preserving full entry objects on `compact: false` and all `#1024` failure guards.
- **`nvm` (#18):** Unify `NvmResultSchema` into a single flat object covering all 5 actions (`list`, `current`, `ls-remote`, `exec`, `version`) plus `CompactStreamSchemaFields`, add `compact` input (default `true`), apply `compactStreamFields` on `exec`, and emit compact version strings on `ls-remote`.
