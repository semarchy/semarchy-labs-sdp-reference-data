---
name: reference-data
description: Use the company's governed reference data (the ReferenceData data product of a Semarchy tenant, read through its MCP server) while designing or loading another data product — look up code sets, resolve source values to standard codes through the source code mappings, and propose what is missing (a mapping, a code, a change) as a record waiting for review by the reference data steward and owner. Use when a design needs a code set (country, currency, language...), when source values must be translated to standard codes, or when a value has no code. Asks for the MCP server, the tenant and the data location when they are not known. Not for editing reference data directly (that goes through the ReferenceData application and its workflows).
metadata:
  domain: reference-data
  group: governance
---

# Reference data

`<plugin>` is the folder two levels above this file. The design reads ReferenceData through its
MCP server (named queries `ResolveSourceCode`, `MappingsBySource`, `Suggest<CodeSet>`), as
governance-check reads the rules; the scripts count, resolve whole columns and write. Helper: `node <plugin>/tools/refdata.mjs`
(`codes`, `resolve`, `status`, `propose-mapping`, `propose-code`, `request`, `clients`, `copy-codes`,
`resubmit`, `explain`: why one consumer record is unresolved or rejected, and what to do); bundle generator `node <plugin>/tools/lookup-bundle.mjs`.

## Decide
- **A value to translate**: only `code` and `mapping ACTIVE` results are standard codes; a suggestion
  is a proposal, not a fact.
- **A value with no code or no mapping**: propose it (mapping, code or request), shown first, sent
  only once the user agrees.
- **Codes in a consumer data product**: a lookup on ReferenceData, after the data quality report,
  unless the user asks for it up front. Mappings are never copied.

## Recipes
Read the recipe of the step you are in, before doing it; every one is part of this skill.

| Recipe | Read it |
|---|---|
| [preconditions](references/recipes/preconditions.md) | first, every time (§ 0) |
| [lookup-and-resolve](references/recipes/lookup-and-resolve.md) | to read a code set or resolve source values (§ 1) |
| [propose-missing](references/recipes/propose-missing.md) | a mapping, a code or a change is missing (§ 2) |
| [consumer-lookup](references/recipes/consumer-lookup.md) | a consumer data product must use the codes (§ 3) |

## What refuses
- `propose-mapping`, `propose-code`, `request`, `clients`, `copy-codes`, `resubmit` without `--yes`
  only print what would be sent; existing mappings and requests are never overwritten.
- A load refused with HTTP 403 is a missing `ReferenceDataContributor` role: say so, do not retry
  (except right after a role assignment, which takes about 2 minutes).

## Until the product checks it
- Never hard-code a translation in the data product (`CASE WHEN`, alias, LOV entry, corrected source
  file): it goes to ReferenceData as a proposal; upper case and trimming only.
- Never fix `Ref<A>` by hand in the consumer; never add an enricher cache to the lookups.
- Never print a token or an API key.

## Report

List the values resolved and how (code, mapping), the suggestions, what was proposed (or only shown
as a dry run), and what is left unresolved.

## Done when
- Every source value is a standard code, an ACTIVE mapping, or a proposal or request the user saw.
- Nothing was sent without the user's yes.
