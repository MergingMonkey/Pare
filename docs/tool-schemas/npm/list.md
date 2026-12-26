# npm > list

Lists installed packages as structured dependency data with version information. Auto-detects package manager via lock files.

**Command**: `npm ls --json --depth=0` / `pnpm list --json --depth=0` / `yarn list --json --depth=0`

## Input Parameters

| Parameter        | Type                            | Default     | Description                                                                                                                       |
| ---------------- | ------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `path`           | string                          | cwd         | Project root path                                                                                                                 |
| `depth`          | number                          | `0`         | Dependency tree depth (`0` = top-level only)                                                                                      |
| `packages`       | string[]                        | —           | Specific package names to check if installed                                                                                      |
| `workspace`      | string                          | —           | Workspace to list packages for (`--workspace` for npm)                                                                            |
| `args`           | string[]                        | —           | Escape-hatch for PM-specific flags                                                                                                |
| `compact`        | boolean                         | `true`      | Always compact when `true`: keeps `dependencyCount`, `problems`, and first 20 flattened top-level deps. Set `false` for full tree |
| `production`     | boolean                         | —           | Show only production dependencies (`--omit=dev` / `--prod`)                                                                       |
| `all`            | boolean                         | —           | Show complete dependency tree (`--all` for npm)                                                                                   |
| `long`           | boolean                         | —           | Show extended info (`--long`)                                                                                                     |
| `global`         | boolean                         | —           | List globally installed packages (`--global`)                                                                                     |
| `packageManager` | `"npm"` \| `"pnpm"` \| `"yarn"` | auto-detect | Package manager to use. Auto-detected from lock files if not specified                                                            |
| `filter`         | string                          | —           | pnpm workspace filter pattern (e.g., `@scope/pkg`). Only used with pnpm                                                           |

## Output Schema (`NpmListSchema`)

| Field                    | Type                            | Description                                                                              |
| ------------------------ | ------------------------------- | ---------------------------------------------------------------------------------------- |
| `packageManager`         | `"npm"` \| `"pnpm"` \| `"yarn"` | Package manager used (optional)                                                          |
| `name`                   | string                          | Root package name                                                                        |
| `version`                | string                          | Root package version                                                                     |
| `dependencies`           | Record<string, NpmListDep>?     | Dependency map (top 20 flattened entries in compact mode; full tree on `compact: false`) |
| `problems`               | string[]?                       | Problems reported by `npm ls` (always preserved in compact mode)                         |
| `dependencyCount`        | number?                         | Total dependency count including nested ones (set in compact mode)                       |
| `omittedDependencyCount` | number?                         | Number of top-level dependencies omitted beyond the compact cap of 20                    |

## Compact Default Response (`compact: true`)

```json
{
  "packageManager": "npm",
  "name": "my-app",
  "version": "1.0.0",
  "dependencyCount": 42,
  "dependencies": {
    "express": { "version": "4.18.3", "type": "dependency" },
    "lodash": { "version": "4.17.21", "type": "dependency" }
  },
  "omittedDependencyCount": 12,
  "problems": ["missing: peer@^2.0.0, required by my-app@1.0.0"]
}
```

## Notes

- Uses `compactDualOutput(..., NpmListSchema, { alwaysCompact: true })`, so compact output is applied unconditionally whenever `compact !== false` (even for pretty-printed `--json` output).
- Compact mode drops nested dependency trees, caps top-level dependencies at 20, sets `dependencyCount` (including nested deps) and `omittedDependencyCount`, and **always preserves `problems`**.
- Pass `compact: false` to receive the full nested dependency tree.
