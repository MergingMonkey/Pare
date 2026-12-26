# git > status

Returns the working tree status as structured data. Compact mode is returned unconditionally by default (`compact !== false`).

**Command**: `git status --porcelain=v1|v2 --branch`

## Input Parameters

| Parameter          | Type           | Default | Description                                                                                                          |
| ------------------ | -------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| `path`             | string         | cwd     | Repository path                                                                                                      |
| `porcelainVersion` | `"v1" \| "v2"` | `"v1"`  | Porcelain output version                                                                                             |
| `compact`          | boolean        | `true`  | Omit empty file arrays and default `porcelainVersion: "v1"` (default). Set `false` for full schema with all 5 arrays |

## Success — Clean Working Tree

<table>
<tr><th></th><th>Pare Compact (default)</th><th>Pare Full (`compact: false`)</th></tr>
<tr>
<td><strong>Output</strong></td>
<td>

```json
{
  "branch": "main",
  "upstream": "origin/main",
  "ahead": 0,
  "behind": 0,
  "clean": true
}
```

</td>
<td>

```json
{
  "branch": "main",
  "upstream": "origin/main",
  "ahead": 0,
  "behind": 0,
  "staged": [],
  "modified": [],
  "deleted": [],
  "untracked": [],
  "conflicts": [],
  "clean": true
}
```

</td>
</tr>
</table>

## Success — Dirty Working Tree

<table>
<tr><th></th><th>Pare Compact (default)</th><th>Pare Full (`compact: false`)</th></tr>
<tr>
<td><strong>Output</strong></td>
<td>

```json
{
  "branch": "feature/auth",
  "upstream": "origin/feature/auth",
  "ahead": 2,
  "behind": 0,
  "staged": [
    { "file": "src/auth.ts", "status": "added" },
    { "file": "src/index.ts", "status": "modified" }
  ],
  "modified": ["src/utils.ts"],
  "untracked": [".env.local", "tmp/debug.log"],
  "clean": false
}
```

</td>
<td>

```json
{
  "branch": "feature/auth",
  "upstream": "origin/feature/auth",
  "ahead": 2,
  "behind": 0,
  "staged": [
    { "file": "src/auth.ts", "status": "added" },
    { "file": "src/index.ts", "status": "modified" }
  ],
  "modified": ["src/utils.ts"],
  "deleted": [],
  "untracked": [".env.local", "tmp/debug.log"],
  "conflicts": [],
  "clean": false
}
```

</td>
</tr>
</table>

## Token Savings

Measured against `MergingMonkey/Pare` outputs (`estimateTokens` = `Math.ceil(len / 4)`):

| Fixture                  | Before (`SC / content / Total`) | After (`SC / content / Total`) | Saved  |
| ------------------------ | ------------------------------- | ------------------------------ | ------ |
| `status v1` (clean)      | 37 / 6 / **43**                 | 19 / 6 / **25**                | -41.9% |
| `status v1` (1 modified) | 48 / 22 / **70**                | 35 / 22 / **57**               | -18.6% |
| `status v2` (clean)      | 43 / 6 / **49**                 | 25 / 6 / **31**                | -36.7% |

## Notes

- Compact mode (`compact !== false`) omits empty `staged`, `modified`, `deleted`, `untracked`, and `conflicts` arrays and default `porcelainVersion: "v1"` (while preserving `"v2"` when requested)
- Safety invariant: `clean` (`boolean`) is always emitted, and non-empty `conflicts`, `untracked`, `modified`, `deleted`, and `staged` arrays are **never** omitted or truncated
- Identical compact logic applies to both `porcelainVersion: "v1"` and `"v2"`
- Pass `compact: false` if a consumer expects all 5 arrays to always be present
- Conflict detection covers both-modified (`UU`), added-by-both (`AA`), and other unmerged states
