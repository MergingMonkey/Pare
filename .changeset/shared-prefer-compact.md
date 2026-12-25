---
"@paretools/shared": patch
---

Add opt-in `CompactDualOutputOptions` (`{ alwaysCompact?: boolean }`) to `compactDualOutput` and `strippedCompactDualOutput` so tools with verbose raw CLI output (e.g. `--porcelain`, `-vv`, pretty-printed `--json`) can unconditionally apply `compactMap` when `compact !== false`, while preserving the existing `structuredTokens >= rawTokens` heuristic by default.
