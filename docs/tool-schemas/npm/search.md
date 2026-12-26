# npm > search

Searches the npm registry for packages matching a query. Always uses npm (pnpm and yarn do not have a search command).

**Command**: `npm search <query> --json --searchlimit=20`

## Input Parameters

| Parameter      | Type    | Default      | Description                                                                                           |
| -------------- | ------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| `query`        | string  | _(required)_ | Search query string                                                                                   |
| `path`         | string  | cwd          | Project root path                                                                                     |
| `limit`        | number  | `20`         | Maximum number of results to return                                                                   |
| `exclude`      | string  | —            | Exclude packages matching this text (`--searchexclude`)                                               |
| `registry`     | string  | —            | Registry URL to search (`--registry`)                                                                 |
| `searchopts`   | string  | —            | Advanced search filtering options (`--searchopts`)                                                    |
| `compact`      | boolean | `true`       | Always compact when `true`: keeps `name`, `version`, and `description`. Set `false` for full metadata |
| `preferOnline` | boolean | —            | Bypass cache and fetch fresh results (`--prefer-online`)                                              |

## Output Schema (`NpmSearchSchema`)

| Field            | Type                            | Description                                        |
| ---------------- | ------------------------------- | -------------------------------------------------- |
| `packageManager` | `"npm"` \| `"pnpm"` \| `"yarn"` | Package manager used (always `"npm"` in full mode) |
| `packages`       | NpmSearchPackage[]              | Matching packages                                  |

Each `NpmSearchPackage` contains `name`, `version`, `description` (and in `compact: false` mode: `author`, `date`, `keywords`, `score`, `links`, `scope`).

## Compact Default Response (`compact: true`)

```json
{
  "packages": [
    {
      "name": "express",
      "version": "5.0.1",
      "description": "Fast, unopinionated, minimalist web framework"
    }
  ]
}
```

## Notes

- Uses `compactDualOutput(..., NpmSearchSchema, { alwaysCompact: true })`, so compact output is applied unconditionally whenever `compact !== false`.
- Compact mode drops `author`, `date`, `keywords`, `score`, `links`, `scope`, and `packageManager`.
- Pass `compact: false` to receive full registry metadata for each matching package.
