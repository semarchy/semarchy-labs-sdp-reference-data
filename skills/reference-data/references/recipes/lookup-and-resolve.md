# Look up and resolve

Part of the reference-data skill ([SKILL.md](../../SKILL.md)). `<plugin>` is the sdp-reference-data plugin folder; helper: `node <plugin>/tools/refdata.mjs`.

## 1. Look up and resolve

- Code set content: `refdata.mjs codes Country --fields Code,Name` (any entity of the data product).
- Source values: `refdata.mjs resolve Country France FRA Deutschland --code-set COUNTRY --source-system CRM --match-on Name`.
  Each value comes back as `code` (already standard), `mapping ACTIVE` (translated by an approved
  mapping), `mapping PROPOSED` / `mapping RETIRED` (already proposed, or refused: do not propose
  again), `suggestion` (a code whose code, `--match-on` attribute or translated label has the same
  key; `via` names the translation, e.g. Deutschland -> DE from `CountryTranslation de`), or `unresolved`.
  Labels in other languages come from `<Entity>Translation` when that entity exists
  (`--translations none` to skip it).
- Use only `code` and `mapping ACTIVE` results as standard codes in a design or a load. A suggestion
  is a proposal, not a fact.
- Waiting contributions: `refdata.mjs status`.
- **Never hard-code a translation in the data product.** A suggestion, an unresolved value or a
  source code the mappings do not know (for example `UK` for GB) must not become a `CASE WHEN` in an
  enricher, a hard-coded alias, a LOV entry or a corrected source file. It goes to § 2 as a proposed
  mapping or a request, and the data product reads the mappings once they are approved. Until then the
  value stays as it is and fails the reference check: that error is the evidence the reviewers need.
  Upper case and trimming are allowed: they change the form of a code, not its meaning.
- The source system must exist in the `SourceSystem` code set for a mapping to be proposed
  (`refdata.mjs codes SourceSystem`). If it does not, propose it first (`request --kind OTHER
  --subject SOURCE_SYSTEM`), or ask the user which existing source system the file belongs to.
