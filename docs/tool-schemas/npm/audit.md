# npm > audit

Runs npm/pnpm/yarn audit and returns structured vulnerability data with severity breakdown. Auto-detects package manager via lock files.

**Command**: `npm audit --json` / `pnpm audit --json` / `yarn audit --json`

## Input Parameters

| Parameter         | Type                                                            | Default     | Description                                                                                                                      |
| ----------------- | --------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `path`            | string                                                          | cwd         | Project root path                                                                                                                |
| `level`           | `"info"` \| `"low"` \| `"moderate"` \| `"high"` \| `"critical"` | —           | Minimum severity level (`--audit-level` for npm/pnpm)                                                                            |
| `production`      | boolean                                                         | —           | Audit only production dependencies                                                                                               |
| `omit`            | `("dev" \| "optional" \| "peer")[]`                             | —           | Dependency groups to omit (`--omit` for npm)                                                                                     |
| `workspace`       | string                                                          | —           | Workspace to audit (`--workspace` for npm)                                                                                       |
| `fix`             | boolean                                                         | —           | Run `audit fix`                                                                                                                  |
| `args`            | string[]                                                        | —           | Escape-hatch for PM-specific flags                                                                                               |
| `packageLockOnly` | boolean                                                         | —           | Audit from lockfile without `node_modules` (`--package-lock-only`)                                                               |
| `compact`         | boolean                                                         | `true`      | Compute full `summary`, sort `critical`→`info`, and cap at 20 entries (preserving `range` and `cve`, or `url` + concise `title`) |
| `packageManager`  | `"npm"` \| `"pnpm"` \| `"yarn"`                                 | auto-detect | Package manager to use. Auto-detected from lock files if not specified                                                           |

## Output Schema (`NpmAuditOutputSchema`)

Flat object schema covering both successful audits and structured `PareError` failures (`#1024`, no top-level `z.union()`).

| Field                       | Type                            | Description                                                                          |
| --------------------------- | ------------------------------- | ------------------------------------------------------------------------------------ |
| `packageManager`            | `"npm"` \| `"pnpm"` \| `"yarn"` | Package manager used (optional)                                                      |
| `vulnerabilities`           | NpmAuditVuln[]?                 | Vulnerability entries (present on success; capped at 20 in compact mode)             |
| `summary`                   | `NpmAuditSummary`?              | `{ total, critical, high, moderate, low, info }` computed across ALL parsed findings |
| `vulnerabilitiesTruncated`  | boolean?                        | Set to `true` when the list was capped in compact mode                               |
| `omittedVulnerabilityCount` | number?                         | Count of lower-severity vulnerabilities omitted beyond the cap of 20                 |
| `isError`                   | `true`?                         | Present on structured failure (`PareError`)                                          |
| `category`                  | PareErrorCategory?              | Error category (e.g., `"configuration-error"`)                                       |
| `message`                   | string?                         | Error message                                                                        |
| `command`                   | string?                         | Command that failed                                                                  |
| `exitCode`                  | number?                         | Exit code on failure                                                                 |
| `suggestion`                | string?                         | Remediation hint                                                                     |

Each `NpmAuditVuln` includes `name`, `severity`, `fixAvailable`, and optional `range`, `cve`, `title`, `url`, `cwe`.

## Compact Default Response (`compact: true`)

```json
{
  "packageManager": "npm",
  "vulnerabilities": [
    {
      "name": "lodash",
      "severity": "critical",
      "fixAvailable": true,
      "range": "<4.17.21",
      "cve": "CVE-2021-23337"
    },
    {
      "name": "qs-like",
      "severity": "high",
      "fixAvailable": true,
      "range": "<6.11.0",
      "title": "Prototype Pollution",
      "url": "https://github.com/advisories/GHSA-1234-5678-9abc"
    }
  ],
  "summary": { "total": 25, "critical": 1, "high": 4, "moderate": 5, "low": 15, "info": 0 },
  "vulnerabilitiesTruncated": true,
  "omittedVulnerabilityCount": 5
}
```

## Notes

- `summary` counts are **always computed across all parsed findings before sorting and capping**, so critical/high counts are never obscured.
- Sorting prioritizes `critical` → `high` → `moderate` → `low` → `info` before applying the 20-entry compact cap.
- Compact entries always retain `name`, `severity`, `fixAvailable`, `range` (when present), and `cve` (when present). When `cve` is absent, compact mode retains `url` (e.g., GHSA link) and a concise `title` (capped at 80 chars) so non-CVE advisories remain uniquely identifiable and actionable.
- All `#1024` silent-failure guards (`errorOutput(classifyError(...))` on parse error or non-zero exit with zero parsed findings) execute **before** compaction.
- Pass `compact: false` for all vulnerability entries with full `title`, `url`, `range`, `cve`, and `cwe` fields.
