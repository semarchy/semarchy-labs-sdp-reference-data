# Preconditions

Part of the reference-data skill ([SKILL.md](../../SKILL.md)). `<plugin>` is the sdp-reference-data plugin folder; helper: `node <plugin>/tools/refdata.mjs`.

## 0. Preconditions

```
node <plugin>/tools/toolkit-config.mjs doctor reference-data
```

It checks node, the `sem` CLI and its sign-in, and the context (`tenant.url`,
`referenceData.dataLocation` in `sdp-toolkit.config.json` at the project root). Ask the user for every
missing value and save it with `node <plugin>/tools/toolkit-config.mjs set <key> <value>`. The `sem`
profile must point to the same tenant. Never print a token.
