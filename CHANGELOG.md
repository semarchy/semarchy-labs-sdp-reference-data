# Changelog

All notable changes to this plugin. Versions follow the plugin version in
`.claude-plugin/plugin.json`.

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
