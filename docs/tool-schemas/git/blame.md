# git > blame

Shows commit annotations for a file, grouped by commit. Compact output is returned unconditionally by default (`compact !== false`).

**Command**: `git blame --porcelain [-L<start>,<end>] -- <file>`

## Input Parameters

| Parameter   | Type    | Default | Description                                                                                      |
| ----------- | ------- | ------- | ------------------------------------------------------------------------------------------------ |
| `path`      | string  | cwd     | Repository path                                                                                  |
| `file`      | string  | --      | File path to blame                                                                               |
| `startLine` | number  | --      | Start line number for blame range                                                                |
| `endLine`   | number  | --      | End line number for blame range                                                                  |
| `compact`   | boolean | `true`  | Return compact blame output (default). Set `false` for full 40-char hashes, email, and line text |

## Success

<table>
<tr><th></th><th>Standard CLI Output</th><th>Pare Response</th></tr>
<tr>
<td><strong>Compact (default)</strong></td>
<td><em>n/a</em></td>
<td>

```json
{
  "commits": [
    { "hash": "abc12345", "author": "Alice", "date": "2026-02-10", "lines": "1-2,6" },
    { "hash": "def56789", "author": "Bob", "date": "2026-02-12", "lines": "3-5" }
  ],
  "file": "src/schemas/index.ts"
}
```

</td>
</tr>
<tr>
<td><strong>Full (`compact: false`)</strong></td>
<td>

```
abc12345 (Alice 2026-02-10 14:30:00 +0000  1) import { z } from "zod";
abc12345 (Alice 2026-02-10 14:30:00 +0000  2)
def56789 (Bob   2026-02-12 09:00:00 +0000  3) export const Schema = z.object({
def56789 (Bob   2026-02-12 09:00:00 +0000  4)   name: z.string(),
def56789 (Bob   2026-02-12 09:00:00 +0000  5)   value: z.number(),
abc12345 (Alice 2026-02-10 14:30:00 +0000  6) });
```

</td>
<td>

```json
{
  "commits": [
    {
      "hash": "abc1234567890abcdef1234567890abcdef12345",
      "author": "Alice",
      "email": "alice@example.com",
      "date": "2026-02-10T14:30:00.000Z",
      "lines": [
        { "lineNumber": 1, "content": "import { z } from \"zod\";" },
        { "lineNumber": 2, "content": "" },
        { "lineNumber": 6, "content": "});" }
      ]
    },
    {
      "hash": "def5678901234567890abcdef1234567890abcde",
      "author": "Bob",
      "email": "bob@example.com",
      "date": "2026-02-12T09:00:00.000Z",
      "lines": [
        { "lineNumber": 3, "content": "export const Schema = z.object({" },
        { "lineNumber": 4, "content": "  name: z.string()," },
        { "lineNumber": 5, "content": "  value: z.number()," }
      ]
    }
  ],
  "file": "src/schemas/index.ts"
}
```

</td>
</tr>
</table>

## Token Savings

Measured against `packages/server-git/src/tools/diff.ts` (`estimateTokens` = `Math.ceil(len / 4)`):

| Fixture                            | Before (`SC / content / Total`) | After (`SC / content / Total`) | Saved  |
| ---------------------------------- | ------------------------------- | ------------------------------ | ------ |
| `blame` (`tools/diff.ts`, compact) | 6,928 / 9,273 / **16,201**      | 110 / 71 / **181**             | -98.9% |

## Notes

- Commits are grouped by full 40-character SHA for collision safety in `parseBlameOutput`
- Compact mode (`compact !== false`) always activates via `alwaysCompact`, drops `email`, full ISO timestamps, and per-line `content`, retains `author` and `YYYY-MM-DD` `date` for provenance, compresses line numbers into range strings (e.g., `"1-2,6"`), and shortens hashes to `>=8` chars (widening any prefix that collides with another commit in the same result; uncommitted `00000000...` stays `00000000`)
- Pass `compact: false` for full 40-char hashes, `email`, ISO `date`, and per-line `{ lineNumber, content }`
- Line range filtering (`startLine`/`endLine`) maps to git's `-L` flag
- File path resolution handles case sensitivity on Windows
