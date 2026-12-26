# npm > nvm

Manages Node.js versions via nvm. Supports listing installed versions, showing the current version, listing remote versions, resolving version aliases, and executing commands under a specific Node.js version. Supports both Unix nvm and nvm-windows.

**Command**: `nvm list` / `nvm current` / `nvm ls-remote` / `nvm exec` / `nvm version`

## Input Parameters

| Parameter       | Type                                                                | Default      | Description                                                                                          |
| --------------- | ------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------- |
| `action`        | `"list"` \| `"current"` \| `"ls-remote"` \| `"exec"` \| `"version"` | _(required)_ | Action to perform                                                                                    |
| `path`          | string                                                              | cwd          | Working directory for `.nvmrc` detection and `exec`                                                  |
| `version`       | string                                                              | —            | Node.js version for `exec` or `version` (e.g., `20`, `20.11.1`, `lts/iron`)                          |
| `command`       | string                                                              | —            | Command to run for `exec` (gated by `assertAllowedByPolicy`)                                         |
| `args`          | string[]                                                            | —            | Arguments for `command` in `exec`                                                                    |
| `majorVersions` | number (`1..20`)                                                    | `4`          | For `ls-remote`: limit to the last N major Node.js versions                                          |
| `compact`       | boolean                                                             | `true`       | Truncate `exec` streams (40 head / 10 tail lines, 8 KiB cap) and emit string entries for `ls-remote` |

## Output Schema (`NvmResultSchema`)

Unified flat object schema covering all 5 actions (no top-level `z.union()`):

| Field              | Type                             | Actions                                   | Description                                                                                |
| ------------------ | -------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| `current`          | string?                          | `list`, `current`, `version`              | Currently active Node.js version                                                           |
| `versions`         | `(NvmVersionEntry \| string)[]`? | `list`, `current`, `ls-remote`, `version` | Installed or remote versions (`"v20.19.0 (iron)"` strings for `ls-remote` in compact mode) |
| `resolvedVersion`  | string?                          | `version`                                 | Resolved version identifier (e.g., `v20.11.1`)                                             |
| `requestedVersion` | string?                          | `version`                                 | Requested version query                                                                    |
| `default`          | string?                          | `list`                                    | Default alias version                                                                      |
| `which`            | string?                          | `list`, `current`                         | Filesystem path to the active Node.js binary                                               |
| `required`         | string?                          | `current`                                 | Version required by `.nvmrc` in `path`                                                     |
| `version`          | string?                          | `exec`                                    | Node.js version used for execution                                                         |
| `exitCode`         | number?                          | `exec`                                    | Process exit code (`0` = success)                                                          |
| `stdout`           | string?                          | `exec`                                    | Standard output (omitted when empty in compact mode)                                       |
| `stderr`           | string?                          | `exec`                                    | Standard error (omitted when empty in compact mode)                                        |
| `success`          | boolean?                         | `exec`                                    | Whether `exitCode === 0`                                                                   |
| `stdoutTruncated`  | boolean?                         | `exec`                                    | Set to `true` when `stdout` was truncated in compact mode                                  |
| `stderrTruncated`  | boolean?                         | `exec`                                    | Set to `true` when `stderr` was truncated in compact mode                                  |
| `stdoutTotalLines` | number?                          | `exec`                                    | Total `stdout` line count before truncation                                                |
| `stderrTotalLines` | number?                          | `exec`                                    | Total `stderr` line count before truncation                                                |

## Examples

### `ls-remote` (Compact Default)

```json
{
  "versions": ["v20.19.0 (iron)", "v22.14.0"]
}
```

### `exec` (Compact Default, Truncated)

```json
{
  "version": "v20.19.0",
  "exitCode": 0,
  "stdout": "... (first 40 lines)\n... (20 lines omitted) ...\n... (last 10 lines)",
  "success": true,
  "stdoutTruncated": true,
  "stdoutTotalLines": 70
}
```

## Notes

- Fixes the pre-existing schema mismatch where `exec` and `ls-remote` failed strict AJV validation against `NvmResultSchema`.
- `action: "exec"` enforces `assertNoFlagInjection` on `version`/`command` and `assertAllowedByPolicy(command, "npm")`.
- Pass `compact: false` to receive `{ version, lts? }` objects from `ls-remote` and full untruncated `stdout`/`stderr` from `exec`.
