# Semarchy Labs: SDP reference data

![Semarchy Labs: SDP reference data](docs/assets/banner.png)

> **Semarchy Labs: experimental.** This plugin is not a Semarchy product and is not covered by
> Semarchy Support. Use it in sandbox environments only, and review everything it generates or
> sends before any deployment.

A Claude Code plugin (`sdp-reference-data`, version 0.5.1) that lets the design and the loads of a
**Semarchy Data Platform data product** use your company's **governed reference data**, and a data
product to hold it:

- **Skill `reference-data`**: looks up code sets (country, currency, language...) through the MCP
  server of the ReferenceData data product, resolves the values your sources send to standard codes
  through the source code mappings, and proposes what
  is missing (a mapping, a code, a change) as a record waiting for review by the reference data
  steward and owner. It never hard-codes a translation in your data product.
- **`tools/refdata.mjs`**: the same from the command line (`codes`, `resolve`, `propose-mapping`,
  `propose-code`, `request`, `explain`...). Every write is a dry run unless `--yes`.
- **`tools/lookup-bundle.mjs`**: generates, for a consumer data product, the lookup of its coded
  attributes in ReferenceData (REST client enrichers, one rejection per case). Mappings stay in
  ReferenceData; they are never copied.
- **The ReferenceData data product** ([data-product/](data-product/README.md)): code sets with
  translations and validity dates, source code mappings, the *Mapping review* and *Reference
  change* workflows, an overview dashboard and demo data.

## Semarchy Labs status

- **Experimental.** Skills and tools may change or be removed at any time, without notice.
- **No support, no fix commitment.** Not covered by Semarchy Support, SLAs or maintenance
  agreements.
- **May break with new releases** of the Semarchy Data Platform.
- **Sandboxes only.** Use it with test or synthetic data, not against production environments.
- **You stay responsible.** AI agents can produce incorrect output. Review every proposal before
  it is sent, and every approval in ReferenceData. The demo code sets are illustrative subsets,
  not complete standards.
- **Your agent, your provider.** The plugin runs inside your own Claude Code; what it sends to its
  model provider depends on your settings.
- **Issues are not support requests.** See [CONTRIBUTING.md](CONTRIBUTING.md).

## Prerequisites

- [Claude Code](https://docs.claude.com/en/docs/claude-code). Tested with Claude Code, in full agent
  sessions. Other agents have not been tested.
- The **sdp-data-product** plugin
  ([semarchy-labs-dataproduct-design-ai-assistant](https://github.com/semarchy/semarchy-labs-dataproduct-design-ai-assistant)),
  to deploy ReferenceData and to apply the lookup bundle to a consumer data product.
- Node.js 20 or later.
- On Windows: `git config --global core.longpaths true` before adding the marketplace. The
  data product folders hold paths that, cloned under your user folder, pass the 260 characters
  Windows allows by default ("Filename too long").
- The Semarchy Platform CLI, `sem`, signed in (`sem auth login`), and the Semarchy Design CLI,
  `sem-design`: https://docs.semarchy.com/saas/guides/admin/install-platform-cli
- A Semarchy Data Platform tenant with a sandbox data location, and a platform administrator to
  create the roles.
- The MCP server of the ReferenceData data location, registered in Claude Code (the skill falls
  back to the REST API without it):
  `claude mcp add --transport http --scope user reference-data https://<tenant>/mcp/<DataLocation>/mcp`,
  then `/mcp` → `reference-data` → *Authenticate*, and
  `node <plugin>/tools/toolkit-config.mjs set referenceData.mcpServer reference-data`.

## Install

```bash
claude plugin marketplace add https://github.com/semarchy/semarchy-labs-sdp-reference-data.git
claude plugin install sdp-reference-data@semarchy-labs-sdp-reference-data
claude plugin list
```

Restart Claude Code. The skill `reference-data` is then available.

## First result in 10 minutes

With ReferenceData deployed and its demo data loaded (steps 1 to 3 of the
[tutorial](docs/tutorial.md)), open Claude Code in any folder and ask:

> Our German ERP (ERP_DE) sends the countries D, A, CH and Deutschland. Which standard codes are
> they?

The skill resolves each value: `CH` is a standard code, `D` and `A` resolve through ACTIVE mappings of
ERP_DE, and `Deutschland` comes
back as a suggestion (`DE`, from the German country name) that it offers to propose as a mapping.

## With the other SDP plugins (optional)

The plugin works alone. With
[sdp-dq-report](https://github.com/semarchy/semarchy-labs-sdp-dq-report), the data quality report
measures the gap between your source values and the code sets and proposes the missing mappings
and codes from the report. With
[sdp-governance](https://github.com/semarchy/semarchy-labs-sdp-governance), the reference data
rules (`REF-*`) of your governance office are implemented as lookups. None is a dependency.

## Documentation

- [Tutorial](docs/tutorial.md): deploy ReferenceData, resolve values, propose a mapping, approve
  it, explain a rejected record.
- [Configuration](docs/configuration.md): the project context file and the Semarchy roles.
- [Troubleshooting](docs/troubleshooting.md).
- The skill: [skills/reference-data/SKILL.md](skills/reference-data/SKILL.md).
- The data product: [data-product/README.md](data-product/README.md) and its
  [demo data](data-product/resources/demo-data/README.md).

## License

Apache-2.0, see [LICENSE](LICENSE) and [NOTICE](NOTICE). The Semarchy CLIs are separate products
under their own license agreements; they are not included.
