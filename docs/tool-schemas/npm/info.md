# npm > info

Shows package metadata from the npm registry. Works with npm, pnpm, and yarn (all query the same registry).

**Command**: `npm info <package> --json` / `pnpm info <package> --json` / `yarn info <package> --json`

## Input Parameters

| Parameter        | Type                            | Default      | Description                                                                                                           |
| ---------------- | ------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `package`        | string                          | _(required)_ | Package name to look up (e.g., `express`, `lodash@4.17.21`)                                                           |
| `path`           | string                          | cwd          | Project root path                                                                                                     |
| `registry`       | string                          | —            | Registry URL (`--registry`)                                                                                           |
| `field`          | string                          | —            | Query a single field (e.g., `engines`, `peerDependencies`, `versions`)                                                |
| `workspace`      | string                          | —            | Workspace for scoped queries (`--workspace` for npm)                                                                  |
| `compact`        | boolean                         | `true`       | Always compact when `true`: keeps summary fields plus `dependencyCount`/`versionCount`. Set `false` for full metadata |
| `packageManager` | `"npm"` \| `"pnpm"` \| `"yarn"` | auto-detect  | Package manager to use. Auto-detected from lock files if not specified                                                |

## Output Schema (`NpmInfoSchema`)

| Field              | Type                            | Description                                                                      |
| ------------------ | ------------------------------- | -------------------------------------------------------------------------------- |
| `packageManager`   | `"npm"` \| `"pnpm"` \| `"yarn"` | Package manager used (optional)                                                  |
| `name`             | string                          | Package name                                                                     |
| `version`          | string?                         | Latest or requested version (absent on single-field `field` queries)             |
| `description`      | string?                         | Package description                                                              |
| `field`            | string?                         | Echoed field name when `field` input is supplied                                 |
| `value`            | unknown?                        | Returned value for single-field `field` queries                                  |
| `license`          | string?                         | SPDX license identifier                                                          |
| `homepage`         | string?                         | Package homepage URL                                                             |
| `isDeprecated`     | boolean?                        | Whether the package is deprecated (always preserved in compact mode when `true`) |
| `dependencyCount`  | number?                         | Runtime dependency count (set in compact mode)                                   |
| `versionCount`     | number?                         | Published version count (set in compact mode)                                    |
| `dependencies`     | Record<string, string>?         | Full runtime dependencies (`compact: false` only)                                |
| `peerDependencies` | Record<string, string>?         | Peer dependencies (`compact: false` only)                                        |
| `engines`          | Record<string, string>?         | Engine requirements (`compact: false` only)                                      |
| `dist`             | `{ tarball?: string }`?         | Distribution tarball metadata (`compact: false` only)                            |
| `repository`       | `{ type?, url? }`?              | Source repository metadata (`compact: false` only)                               |
| `keywords`         | string[]?                       | Package keywords (`compact: false` only)                                         |
| `versions`         | string[]?                       | All published versions (`compact: false` only)                                   |

## Compact Default Response (`compact: true`)

```json
{
  "name": "express",
  "version": "5.0.1",
  "description": "Fast, unopinionated, minimalist web framework",
  "license": "MIT",
  "homepage": "https://expressjs.com/",
  "dependencyCount": 31,
  "versionCount": 279
}
```

## Notes

- Uses `compactDualOutput(..., NpmInfoSchema, { alwaysCompact: true })`, so compact output is applied unconditionally whenever `compact !== false`.
- `isDeprecated: true` and single-field `field`/`value` queries are always preserved in compact mode.
- Pass `compact: false` for full dependencies, peerDependencies, engines, repository, keywords, dist tarball, and version list.
- Yarn Classic `{ type: "inspect", data: { ... } }` envelopes are unwrapped automatically.
