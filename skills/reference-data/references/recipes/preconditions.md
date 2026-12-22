# Preconditions

Part of the reference-data skill ([SKILL.md](../../SKILL.md)). `<plugin>` is the sdp-reference-data plugin folder; helper: `node <plugin>/tools/refdata.mjs`.

## 0. Preconditions: find the reference data server, ask for what is missing

```
node <plugin>/tools/toolkit-config.mjs doctor reference-data
```

It checks node, the `sem` CLI and its sign-in, the context (`tenant.url`,
`referenceData.dataLocation` in `sdp-toolkit.config.json` at the project root) and, when
`referenceData.mcpServer` is set, that the MCP server is connected. Ask the user for every missing
value and save it with `node <plugin>/tools/toolkit-config.mjs set <key> <value>`. The `sem` profile
(`tenant.semProfile`, else the active one) must point to the same tenant. Never print a token.

When ReferenceData is on another tenant than the data product (`referentials.url` and
`referentials.semProfile` set), reads and proposals go there, while `copy-codes`, `resubmit`,
`explain` and `clients` work on the consumer's tenant (`tenant.url`); `doctor` checks both profiles.
Never ask the user to switch the active profile.

The design reads ReferenceData through its **MCP server**, as governance-check reads the rules: the
agent asks the referential itself, with the named queries of its interface. Scripts keep what must
be exact and repeatable (counts, bulk resolution) and every write (proposals, code copies,
resubmits); the data product's lookups stay REST client enrichers at runtime.

1. **Which server.** Read `referenceData.mcpServer` in `sdp-toolkit.config.json`. Absent: look for
   connected tools that expose `executeGDNamedQuery` with the named query `ResolveSourceCode`
   (`mcp__<server>__executeGDNamedQuery`); one candidate: confirm it with the user; none or several:
   **ask the user** which MCP server serves their ReferenceData. Save the answer
   (`toolkit-config.mjs set referenceData.mcpServer <name>`).
2. **Not registered yet.** Give the user the command to run themselves, then restart or `/mcp`:
   `claude mcp add --transport http --scope user <name> https://<tenant>/mcp/<DataLocation>/mcp`.
   Never register it yourself, never ask for a token.
3. **Connected but unauthenticated.** Tell the user to run `/mcp` → `<name>` → *Authenticate*.
4. **No MCP server, or its named queries fail** (HTTP 500 on `executeGDNamedQuery` while
   `getDataProductModel` works): use `refdata.mjs` for the reads (§ 1 says which command), say that
   the MCP server is missing or failing, and go on: the answers are the same.

Interface contract used here (named queries of the ReferenceData data product, GD view):
`ResolveSourceCode(source, codeSet, value)`, `MappingsBySource(source[, codeSet])`,
`SuggestCountry(value)`, `SuggestCurrency(value)`, `Countries`. Below, `<server>` is the name found
in step 1.
