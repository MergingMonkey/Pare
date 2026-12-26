# git > show

Shows commit details, tree/tag objects, or raw file content (`file` param) at a given ref. Compact mode is returned unconditionally by default (`compact !== false`).

**Command**: `git show` / `git cat-file` (+ `git ls-tree [--full-tree] <ref> -- <file>` for symlink detection on blob extraction)

## Input Parameters

| Parameter | Type    | Default  | Description                                                                                                |
| --------- | ------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| `path`    | string  | cwd      | Repository path                                                                                            |
| `ref`     | string  | `"HEAD"` | Commit hash, branch, or tag                                                                                |
| `file`    | string  | --       | File path to extract from `ref` (`git show <ref>:<file>`)                                                  |
| `compact` | boolean | `true`   | Compact output (default). Set `false` for full commit details/diff, untruncated blobs, or raw binary bytes |

## Success — Commit

<table>
<tr><th></th><th>Pare Compact (default)</th><th>Pare Full (`compact: false`)</th></tr>
<tr>
<td><strong>Output</strong></td>
<td>

```json
{
  "hashShort": "abc1234",
  "message": "feat: add user authentication",
  "author": "Alice <alice@example.com>",
  "date": "2 days ago"
}
```

</td>
<td>

```json
{
  "hash": "abc1234def5678901234567890abcdef12345678",
  "hashShort": "abc1234",
  "author": "Alice <alice@example.com>",
  "date": "2 days ago",
  "message": "feat: add user authentication",
  "diff": {
    "files": [
      { "file": "src/auth.ts", "status": "added", "additions": 45, "deletions": 0 },
      { "file": "src/index.ts", "status": "modified", "additions": 2, "deletions": 1 }
    ]
  }
}
```

</td>
</tr>
</table>

## Success — Blob Extraction (`file` provided)

- Small text blobs preserve full `fileContent` in compact mode (Gap #926).
- Oversized text blobs are bounded via `truncateStream` defaults (40 head lines, 10 tail lines, 8,192 byte cap) with `fileContentTruncated: true`, `fileContentTotalLines`, and `objectSize`.
- Binary blobs (detected via NUL byte `\0`) set `binary: true` and omit corrupt raw bytes in compact mode (raw `fileContent` preserved on `compact: false`).
- Symlink blobs (detected via `git ls-tree [--full-tree] <ref> -- <file>` mode `120000`) set `isSymlink: true` and keep the link target path in `fileContent`. `--full-tree` is passed for repo-root paths so symlink detection matches `git show <ref>:<file>` in subdirectories.

```json
{
  "objectType": "blob",
  "objectName": "HEAD:src/big.ts",
  "objectSize": 37815,
  "file": "src/big.ts",
  "fileContent": "...(40 head lines)...\n... (890 lines omitted) ...\n...(10 tail lines)...",
  "fileContentTruncated": true,
  "fileContentTotalLines": 940,
  "message": "blob HEAD:src/big.ts"
}
```

## Non-Commit Objects (`tree` / `tag`)

- Preserves multi-line `tree` listings and annotated `tag` messages in compact mode, bounded with `truncateStream` (setting `fileContentTruncated: true` and `fileContentTotalLines` when truncated). Only `commit` summaries keep the first line only.

## Output Fields (New / Optional)

| Field                   | Type               | Description                                                              |
| ----------------------- | ------------------ | ------------------------------------------------------------------------ |
| `binary`                | boolean (optional) | `true` when extracted blob contains binary bytes (e.g. `\0`)             |
| `isSymlink`             | boolean (optional) | `true` when extracted path is a git symlink (mode `120000`)              |
| `fileContentTruncated`  | boolean (optional) | `true` when `fileContent` (or `tree`/`tag` `message`) was stream-bounded |
| `fileContentTotalLines` | number (optional)  | Total line count before compact truncation (present when truncated)      |

## Token Savings

Measured against `HEAD` of `MergingMonkey/Pare` (`estimateTokens` = `Math.ceil(len / 4)`):

| Fixture                                        | Before (`SC / content / Total`) | After (`SC / content / Total`) | Saved  |
| ---------------------------------------------- | ------------------------------- | ------------------------------ | ------ |
| `show blob` (`lib/formatters.ts`, 37,815B)     | 9,398 / 8,979 / **18,377**      | 376 / 322 / **698**            | -96.2% |
| `show blob` (`package.json`, 1,523B, 57 lines) | 492 / 404 / **896**             | 368 / 290 / **658**            | -26.6% |
| `show commit` (`HEAD`)                         | 458 / 250 / **708**             | 54 / 45 / **99**               | -86.0% |
