# git > diff

Returns file-level diff statistics as compact strings by default (`full=false, compact !== false`). Set `full=true` for patch content.

**Command**: `git diff --numstat --summary` (and `git diff` / `--patch` when `full=true`)

## Input Parameters

| Parameter    | Type     | Default | Description                                                                                                          |
| ------------ | -------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| `path`       | string   | cwd     | Repository path                                                                                                      |
| `staged`     | boolean  | `false` | Show staged changes (`--cached`)                                                                                     |
| `ref`        | string   | --      | Compare against a specific ref (branch, tag, commit)                                                                 |
| `file`       | string   | --      | Limit diff to a specific file or directory path                                                                      |
| `files`      | string[] | --      | Limit diff to multiple file or directory paths                                                                       |
| `full`       | boolean  | `false` | Include patch content in `chunks`                                                                                    |
| `atomicFull` | boolean  | `false` | When `full=true`, fetch stats and patch in one git invocation                                                        |
| `compact`    | boolean  | `true`  | Compact string stats (`full=false`) and lockfile exclusion + patch budgets (`full=true`). Set `false` for full data. |

## Success — Stats (`full=false`)

<table>
<tr><th></th><th>Pare Compact (default)</th><th>Pare Full (`compact: false`)</th></tr>
<tr>
<td><strong>Output</strong></td>
<td>

```json
{
  "files": [
    "M +2 -0 src/index.ts",
    "R +1 -1 src/old.ts -> src/new.ts",
    "M +0 -0 assets/logo.png [binary]"
  ]
}
```

</td>
<td>

```json
{
  "files": [
    { "file": "src/index.ts", "status": "modified", "additions": 2, "deletions": 0 },
    {
      "file": "src/new.ts",
      "oldFile": "src/old.ts",
      "status": "renamed",
      "additions": 1,
      "deletions": 1
    },
    {
      "file": "assets/logo.png",
      "status": "modified",
      "additions": 0,
      "deletions": 0,
      "binary": true
    }
  ]
}
```

</td>
</tr>
</table>

## Full Patch Mode (`full=true`)

When `full=true` and `compact !== false`, both `atomicFull` and two-pass paths apply:

- **Lockfile omission:** `pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `bun.lockb`, `bun.lock`, `Cargo.lock`, `poetry.lock`, and `go.sum` patches are omitted unless explicitly targeted via `file`/`files` (exact path or parent directory prefix). Omitted lockfiles remain in `files[]` with accurate `status`/`additions`/`deletions`, `patchOmitted: true`, and `patchOmittedReason: "lockfile"`, plus top-level `omittedLockfiles` and a notice in `content`.
- **Patch budgets:** Enforces a 16 KiB per-file and 64 KiB total patch budget using `truncateStream`. Files partially truncated set `patchTruncated: true`; files fully omitted due to remaining budget set `patchOmitted: true` and `patchOmittedReason: "budget"`; top-level `chunksTruncated: true` is set whenever any truncation or budget omission occurs.
- **Lossless escape hatch:** Pass `compact: false` to bypass both lockfile omission and patch budgets.

```json
{
  "files": [
    {
      "file": "src/index.ts",
      "status": "modified",
      "additions": 2,
      "deletions": 0,
      "chunks": [{ "header": "@@ -10,6 +10,8 @@", "lines": "+  const x = 1;\n" }]
    },
    {
      "file": "pnpm-lock.yaml",
      "status": "modified",
      "additions": 120,
      "deletions": 80,
      "patchOmitted": true,
      "patchOmittedReason": "lockfile"
    }
  ],
  "omittedLockfiles": 1
}
```

## Output Fields (Full Mode)

| Field                        | Type                                | Description                                                      |
| ---------------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| `files[].patchOmitted`       | boolean (optional)                  | `true` when the patch body was intentionally omitted             |
| `files[].patchOmittedReason` | `"lockfile" \| "budget"` (optional) | Why the patch body was omitted                                   |
| `files[].patchTruncated`     | boolean (optional)                  | `true` when the patch body was truncated to fit the byte budget  |
| `omittedLockfiles`           | number (optional)                   | Count of lockfile patches omitted in compact `full=true` mode    |
| `chunksTruncated`            | boolean (optional)                  | `true` when one or more patches were truncated or budget-omitted |

## Notes

- Compact `full=false` strings preserve status letters (`A`/`M`/`D`/`R`/`C`), `oldFile -> file` on renames/copies, and `[binary]` when `binary: true`
- Hand-maintained files such as `CHANGELOG.md` are **not** excluded automatically
- Binary detection runs before lockfile filtering so binary lockfiles (`bun.lockb`) keep `binary: true`
- File path resolution handles case sensitivity on Windows
