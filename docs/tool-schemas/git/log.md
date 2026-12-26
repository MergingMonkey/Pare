# git > log

Returns commit history as compact `"hashShort message (refs)"` strings by default (`compact !== false`). Pass `compact: false` for full commit metadata and `body`.

**Command**: `git log --format=<custom> --max-count=N`

## Input Parameters

| Parameter  | Type    | Default | Description                                                                           |
| ---------- | ------- | ------- | ------------------------------------------------------------------------------------- |
| `path`     | string  | cwd     | Repository path                                                                       |
| `maxCount` | number  | `10`    | Number of commits to return                                                           |
| `ref`      | string  | --      | Branch, tag, or commit to start from                                                  |
| `author`   | string  | --      | Filter by author name or email                                                        |
| `compact`  | boolean | `true`  | Return compact string entries (default). Set `false` for full commit objects + `body` |

## Success

<table>
<tr><th></th><th>Pare Compact (default)</th><th>Pare Full (`compact: false`)</th></tr>
<tr>
<td><strong>Output</strong></td>
<td>

```json
{
  "commits": [
    "e5955b4 docs: update roadmap for v0.8.0 (HEAD -> main, origin/main)",
    "b22708d feat: rebrand for MCP Registry",
    "4d22223 feat(git): add rebase tool"
  ]
}
```

</td>
<td>

```json
{
  "commits": [
    {
      "hash": "e5955b4a1c3d...",
      "hashShort": "e5955b4",
      "author": "Alice <alice@example.com>",
      "date": "2 days ago",
      "message": "docs: update roadmap for v0.8.0",
      "body": "Additional commit body details.",
      "refs": "HEAD -> main, origin/main"
    },
    {
      "hash": "b22708d3f7a2...",
      "hashShort": "b22708d",
      "author": "Bob <bob@example.com>",
      "date": "3 days ago",
      "message": "feat: rebrand for MCP Registry"
    }
  ]
}
```

</td>
</tr>
</table>

## Token Savings

Measured against 15 real commits in `MergingMonkey/Pare` (`estimateTokens` = `Math.ceil(len / 4)`):

| Fixture                     | Before (`SC / content / Total`) | After (`SC / content / Total`) | Saved  |
| --------------------------- | ------------------------------- | ------------------------------ | ------ |
| `log` (15 commits, compact) | 2,337 / 501 / **2,838**         | 310 / 298 / **608**            | -78.6% |
| `log` (15 commits, full)    | 2,337 / 501 / **2,838**         | 2,091 / 501 / **2,592**        | -8.7%  |

## Notes

- Compact mode (`compact !== false`) always activates via `alwaysCompact`, emitting `"hashShort message (refs)"` when `refs` is present or `"hashShort message"` otherwise
- Git's `%h` short hash length is preserved verbatim (never sliced to 7 chars) so hashes remain unambiguous in large repositories
- Full mode (`compact: false`) emits `body` without duplicating `message` (subject) inside `fullMessage`; `fullMessage` remains optional in `GitLogEntrySchema` as a deprecated field for schema compatibility
- The `ref` parameter accepts branches, tags, or commit hashes
- The `author` filter is passed directly to `git log --author=`
