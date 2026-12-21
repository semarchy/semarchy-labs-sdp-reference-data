# Look up and resolve

Part of the reference-data skill ([SKILL.md](../../SKILL.md)). `<plugin>` is the sdp-reference-data plugin folder; helper: `node <plugin>/tools/refdata.mjs`.

## 1. Look up and resolve, through the MCP server

Read with the tools of `<server>` (§ 0). Every answer comes from the referential as it is now:
never from memory, never from an earlier copy.

- **Which code set.** `getDataProductModel` once: the code set entities (Country, Currency,
  Language, SourceSystem…) and their descriptions. The `CodeSet` codes used by the mappings
  (COUNTRY, CURRENCY…) are in the model's list of values `CodeSet`.
- **Code set content.** `getGDEntityList` on the entity, with the fields you need (`Code`, `Name`)
  and a filter when the list is long; `executeGDNamedQuery` `Countries` for the countries with their
  ISO codes and translations.
- **One source value** of source system `S`, code set `C`:
  1. `executeGDNamedQuery` `ResolveSourceCode` (`source=S`, `codeSet=C`, `value=<value>`): a record
     is a **mapping ACTIVE**, its `StandardCode` is the standard code.
  2. No record: the suggestion query of the code set (`SuggestCountry`, `SuggestCurrency`,
     `value=<value>`): `ExactCode` filled means the value **is the code** already; only `Code` filled
     is a **suggestion** (its code, name or a translated label matches, e.g. Deutschland → DE).
     A code set with no suggestion query: `getGDEntityList` filtered on `Code` or `Name`.
  3. Before proposing, `getGDEntityList` on `SourceCodeMapping` filtered on
     `FID_SourceSystem = 'S' AND CodeSet = 'C' AND SourceCode = '<value>'` (all statuses): a
     PROPOSED or RETIRED mapping is already proposed, or refused: do not propose it again.
  4. Nothing at all: **unresolved**.
- **All the mappings of a source system:** `executeGDNamedQuery` `MappingsBySource`
  (`source=S`, optionally `codeSet=C`).
- **A whole column** (more than about ten distinct values, or a load to check): one call of
  `refdata.mjs resolve Country <values…> --code-set COUNTRY --source-system <S> --match-on Name`
  gives the same answers for every value at once (`code`, `mapping ACTIVE`, `mapping PROPOSED` /
  `RETIRED`, `suggestion` with its `via`, `unresolved`). It is also the fallback without MCP server,
  with `refdata.mjs codes <Entity> --fields Code,Name` for a code set and `refdata.mjs status` for the
  waiting contributions.
- Use only `code` and `mapping ACTIVE` results as standard codes in a design or a load. A suggestion
  is a proposal, not a fact.
- **Never hard-code a translation in the data product.** A suggestion, an unresolved value or a
  source code the mappings do not know (for example `UK` for GB) must not become a `CASE WHEN` in an
  enricher, a hard-coded alias, a LOV entry or a corrected source file. It goes to § 2 as a proposed
  mapping or a request, and the data product reads the mappings once they are approved. Until then the
  value stays as it is and fails the reference check: that error is the evidence the reviewers need.
  Upper case and trimming are allowed: they change the form of a code, not its meaning.
- The source system must exist in the `SourceSystem` code set for a mapping to be proposed
  (`getGDEntityList` on `SourceSystem`). If it does not, propose it first (`request --kind OTHER
  --subject SOURCE_SYSTEM`), or ask the user which existing source system the file belongs to.
