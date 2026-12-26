# git > branch

Lists, creates, renames, or deletes branches. List mode returns compact branch-name strings + `current` by default (`compact !== false` and `mergedInto` unset).

**Command**: `git branch -vv` (with `-a` for all, `git branch <name>` for create, `git branch -d` for delete)

## Input Parameters

| Parameter    | Type    | Default | Description                                                                                                |
| ------------ | ------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| `path`       | string  | cwd     | Repository path                                                                                            |
| `create`     | string  | --      | Create a new branch with this name                                                                         |
| `delete`     | string  | --      | Delete branch with this name                                                                               |
| `all`        | boolean | `false` | Include remote branches                                                                                    |
| `mergedInto` | string  | --      | Add `merged`/`unmerged` safe-delete metadata per branch (always forces full branch objects, never compact) |
| `compact`    | boolean | `true`  | Return compact branch-name strings (default). Set `false` for full tracking/lastCommit metadata            |

## Success — List Branches

<table>
<tr><th></th><th>Pare Compact (default)</th><th>Pare Full (`compact: false` or `mergedInto`)</th></tr>
<tr>
<td><strong>Output</strong></td>
<td>

```json
{
  "branches": ["develop", "feature/auth", "main", "release/v1.0"],
  "current": "main"
}
```

</td>
<td>

```json
{
  "branches": [
    { "name": "develop", "current": false, "upstream": "origin/develop", "lastCommit": "111aaaa" },
    { "name": "feature/auth", "current": false, "merged": true, "unmerged": 0 },
    { "name": "main", "current": true, "upstream": "origin/main", "lastCommit": "abc1234" },
    { "name": "release/v1.0", "current": false }
  ],
  "current": "main"
}
```

</td>
</tr>
</table>

## Success - Mutations (create / delete / rename / setUpstream)

Mutations return a compact confirmation rather than the post-mutation listing. On repos
with hundreds of branches the listing ran to tens of thousands of characters and blew past
client output caps (#1037). Call `branch` again with no mutation param to list.

<table>
<tr><th></th><th>Standard CLI Output</th><th>Pare Response</th></tr>
<tr>
<td><strong>Delete</strong></td>
<td>

```
Deleted branch feature/auth (was a1b2c3d).
```

</td>
<td>

```json
{
  "success": true,
  "action": "delete",
  "deleted": ["feature/auth"],
  "force": false
}
```

</td>
</tr>
<tr>
<td><strong>Create</strong></td>
<td>

```

```

</td>
<td>

```json
{
  "success": true,
  "action": "create",
  "branch": "feature/auth",
  "startPoint": "main",
  "force": false,
  "switched": false
}
```

</td>
</tr>
</table>

## Token Savings

Measured against `git branch -vv -a` in `MergingMonkey/Pare` (`estimateTokens` = `Math.ceil(len / 4)`):

| Fixture         | Before (`SC / content / Total`) | After (`SC / content / Total`) | Saved  |
| --------------- | ------------------------------- | ------------------------------ | ------ |
| `branch -vv -a` | 98 / 29 / **127**               | 37 / 26 / **63**               | -50.4% |

## Notes

- Create uses `git branch <name>` and only switches when `switchAfterCreate` is set
- Delete uses `git branch -d` (safe delete); branches with unmerged changes will error
- Mutations return `{ success, action, ... }` and omit `branches` / `current`; list mode returns `{ branches, current }` and omits mutation fields
- When several mutations are combined in one call, the confirmation describes the last one performed (rename -> setUpstream -> create -> delete)
- Compact mode (`compact !== false` when `mergedInto` is unset) always activates via `alwaysCompact`, reducing `branches` to a string array while keeping top-level `current`
- Setting `mergedInto` forces full branch objects so `merged`/`unmerged` safe-delete metadata is never compacted away
