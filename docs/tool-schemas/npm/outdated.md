# npm > outdated

Checks for outdated packages and returns structured update information with current, wanted, and latest versions. Auto-detects package manager via lock files.

**Command**: `npm outdated --json` / `pnpm outdated --json` / `yarn outdated --json`

## Input Parameters

| Parameter        | Type                            | Default     | Description                                                                                     |
| ---------------- | ------------------------------- | ----------- | ----------------------------------------------------------------------------------------------- |
| `path`           | string                          | cwd         | Project root path                                                                               |
| `packages`       | string[]                        | —           | Specific package names to check                                                                 |
| `workspace`      | string                          | —           | Workspace to check (`--workspace` for npm)                                                      |
| `args`           | string[]                        | —           | Escape-hatch for PM-specific flags                                                              |
| `production`     | boolean                         | —           | Check only production dependencies (`--omit=dev` / `--prod`)                                    |
| `all`            | boolean                         | —           | Show all nested outdated dependencies (`--all` for npm)                                         |
| `long`           | boolean                         | —           | Show extended info such as homepage (`--long` for npm/pnpm)                                     |
| `compatible`     | boolean                         | —           | Show only semver-compatible updates (`--compatible` for pnpm)                                   |
| `devOnly`        | boolean                         | —           | Check only dev dependencies (`--dev` for pnpm)                                                  |
| `compact`        | boolean                         | `true`      | Emit `"pkg: current → wanted (latest)"` strings and `count`. Set `false` for full entry objects |
| `packageManager` | `"npm"` \| `"pnpm"` \| `"yarn"` | auto-detect | Package manager to use. Auto-detected from lock files if not specified                          |
| `filter`         | string                          | —           | pnpm workspace filter pattern (e.g., `@scope/pkg`). Only used with pnpm                         |

## Output Schema (`NpmOutdatedSchema`)

| Field            | Type                            | Description                                                                                                                   |
| ---------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `packageManager` | `"npm"` \| `"pnpm"` \| `"yarn"` | Package manager used (optional)                                                                                               |
| `packages`       | `NpmOutdatedItem[] \| string[]` | Compact strings by default; full `{ name, current, wanted, latest, location?, type?, homepage? }` objects on `compact: false` |
| `count`          | number?                         | Total number of outdated packages (set in compact mode)                                                                       |

## Compact Default Response (`compact: true`)

```json
{
  "packageManager": "npm",
  "packages": [
    "lodash: 4.17.15 → 4.17.21 (4.17.21)",
    "typescript: 5.3.3 → 5.3.3 (5.7.2)",
    "express: 4.18.2 → 4.18.3 (5.0.1)"
  ],
  "count": 3
}
```

## Notes

- `npm outdated` returns exit code 1 when outdated packages are found; this is expected behavior.
- All `#1024` failure guards (non-zero exit with empty stdout or npm `{"error": ...}` JSON payload) execute **before** compaction so a crashed run never reports `"All packages are up to date."`.
- Pass `compact: false` to receive full entry objects including optional `location`, `type`, and `homepage` fields.
