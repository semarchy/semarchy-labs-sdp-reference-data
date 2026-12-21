# Changelog

All notable changes to this plugin. Versions follow the plugin version in
`.claude-plugin/plugin.json`.

## [0.4.4] - 2026-12-21

- Semarchy Labs banner at the top of the README.
- Same version for the three plugins of the December 2026 Labs release (sdp-governance,
  sdp-reference-data, sdp-dq-report).

## [0.4.3] - 2026-12-18

- The skill reads ReferenceData through the MCP server of its data location, as governance-check
  reads the rules: code sets, `ResolveSourceCode`, `MappingsBySource`, `SuggestCountry` /
  `SuggestCurrency`, and the mapping statuses before a proposal. `refdata.mjs` stays for a whole
  column, for the writes, and as the fallback without MCP server. The runtime lookup (REST client
  enrichers) does not change.
- New context key `referenceData.mcpServer`; `doctor reference-data` checks that server.

## [0.4.2] - 2026-12-18

- `refdata.mjs explain`: a record rejected by another validation shows those validations and its
  looked-up codes (read from its error records) instead of advising a mapping that exists; an
  ACTIVE mapping is recognised.
- `toolkit-config.mjs`: `doctor` accepts the plugin name; no token expiry warning.

## [0.4.1] - 2026-12-18

- `lookup-bundle.mjs`: an attribute the model already has keeps its description (the lookup's rule
  codes are added to its `Rules:` list) and its length; the merge replaced the description and
  dropped its classification and rule citations.
- `refdata.mjs explain` lists only the looked-up attributes, not every `Src` attribute.

## [0.4.0] - 2026-12-17

First public release as a Semarchy Labs project.

- Skill `reference-data`: looks up code sets, resolves source values to standard codes through the
  source code mappings, and proposes what is missing (mapping, code, request) as a record waiting
  for review.
- `refdata.mjs`: `status`, `codes`, `resolve`, `propose-mapping`, `propose-code`, `request`,
  `copy-codes`, `resubmit`, `explain`, `clients`; every write is a dry run unless `--yes`.
- `lookup-bundle.mjs`: the lookup of coded attributes in a consumer data product (REST client
  enrichers; mappings stay in ReferenceData).
- The ReferenceData data product, in `data-product/`: code sets (country, currency, language,
  pharma classifications...), translations, source code mappings, review workflows, dashboard and
  demo data.
- Every tenant call first checks that the active `sem` profile is signed in to `tenant.url`, and
  stops with a clear message otherwise; an HTTP error prints one line, never an HTML page.
- Platform role files for the five ReferenceData roles, in
  `data-product/resources/platform-administration/`.
- Shorter view name in the data product, so a Windows clone stays under the path length limit.
