# ReferenceData design
Status: Validated

## Purpose
Reference data management (RDM) data product: the code sets shared by the company's business data
products (customer, product, supplier…), managed once and consumed by all.

- Code sets: country, currency, language, sales channel (generic core), plus an illustrative
  life-sciences extension (healthcare professional specialty, healthcare organisation type,
  product classification, dosage form, route of administration, unit of measure), with
  translations (multilingual), validity dates (temporal), hierarchies, and mappings from source
  codes to the standard code;
- Change management: a reference steward proposes a change (a new classification node, or retiring
  a code); the data owner approves it through a workflow with email; the change cascades to the
  master records that use it;
- Consumption: the reference data is itself consumed through Data Product browsing, the APIs and
  the MCP server like any data product (descriptions and AI agent instructions of the code sets
  matter); an agent can join it with another data product on the standard codes.

Drop the life-sciences code sets (entities, workflows, demo data) when they do not fit your domain.

## Structuring decisions
- Label language: English
- Name: ReferenceData   - Platform: SaaS or Self-Hosted   - CLI: sem-design 2.2.0
- Guidelines: plugin default
- Repository: this data product in `plugins/sdp-reference-data/data-product/`, model in `src/ReferenceData`.
- Governance: the design applies the GovernanceRules referential through its MCP server
  (`governance-check` skill), and cites the rule codes in the descriptions (H15).

## Sources
| Feed | Publisher code | What |
|---|---|---|
| Reference data app (authoring, workflows) | RDM | Codes, translations, mappings created and changed by the reference steward (H05) |
| Standard content load (REST loads API) | STD | Initial ISO content: ISO 3166-1 countries, ISO 4217 currencies, ISO 639 languages (H05, H06) |
| Source code mappings feed (optional) | MAP | Source-system codes to map (CRM, ERP, e-commerce), if the mappings are loaded rather than authored (H07) |

## Personas
| Persona | Role name (exact) | Use cases | CRUD | Views | Tasks |
|---|---|---|---|---|---|
| Reference data steward | `ReferenceDataSteward` | Proposes new codes, retirements, translations, mappings; submits for approval | C, R, U | All code sets, drafts, mappings | Rework a rejected change |
| Reference data owner | `ReferenceDataOwner` | Approves or rejects reference data changes (email notification) | R, approve | Changes in review, My tasks | Approve change |
| Consumer (business user) | `ReferenceDataReader` | Reads valid codes, translations and hierarchies | R | Code sets | — |
| Other data products, release loads | semarchyAdmin | Loads the standard content; pushes approved codes to the consuming data products | All | Named queries | — |
| Data quality audit or other data product (technical user) | `ReferenceDataContributor` | Proposes missing mappings (SourceCodeMapping, PROPOSED) and missing codes or unresolved values (ReferenceDataRequest, SUBMITTED) through the REST API, job CONTRIBUTION_INTAKE | C (requests, mappings) | REST loads only | — |
| AI agent (MCP client, own technical user) | `ReferenceDataAgent` | Reads reference data to join it with another data product and draw the graph (6.c) (H13) | R | Named queries, entities through MCP | — |

Roles: semarchyAdmin, `ReferenceDataSteward`, `ReferenceDataOwner`, a read-only role
D06, D10). The personas of 13.★ act without administrator access.

## Entities
All entities **basic** (authored reference data, no matching) (H03). Codes are natural keys,
immutable. Two modelling options for the code sets (H02):

- **Option A (recommended): one entity per code set**: readable screens and APIs per business
  concept, typed attributes (country ISO2/ISO3, currency decimals), hierarchy only where needed.
- **Option B: generic code-set model** (`CodeSet` + `CodeValue` + `CodeTranslation`): any new
  code set without a model change, but generic screens and weaker typing.

Option A, draft list:

| Entity | Kind | Key | Main attributes | Publishers |
|---|---|---|---|---|
| Region | Basic | UN M49 code (3 digits, text) | Name, Level (1 world, 2 continent, 3 sub-region), → Parent (self-reference: hierarchy), ValidFrom, ValidTo, Status | RDM, STD |
| Country | Basic | ISO2 code | ISO3, numeric code, Name, → Region (UN M49 sub-region), ValidFrom, ValidTo, Status | RDM, STD |
| Currency | Basic | ISO 4217 code | Name, Symbol, MinorUnits, ValidFrom, ValidTo, Status | RDM, STD |
| ProductClassification | Basic | Code | Name, Description, Level (1 to 5), → Parent (self-reference: hierarchy), ValidFrom, ValidTo, Status; the WHO ATC classification, 5 levels down to the chemical substances of the demo products (subset, not the full index; licence of the official ATC index to check) | RDM |
| DosageForm | Basic | Code | Name (tablet, capsule, oral suspension…), ValidFrom, ValidTo, Status; illustrative list in the style of the EDQM standard terms (their API needs a licence) | RDM |
| RouteOfAdministration | Basic | Code | Name (oral, intravenous…) | RDM |
| UnitOfMeasure | Basic | Code | Name, symbol (mg, ml, mg/ml) | RDM, STD |
| SalesChannel | Basic | Code | Name, ValidFrom, ValidTo, Status (used by customer accounts) | RDM |
| Specialty | Basic | Code | Name (cardiology, general practice, hospital pharmacy…), ValidFrom, ValidTo (used by healthcare professionals) | RDM |
| HcoType | Basic | Code | Name (hospital, pharmacy, wholesaler, clinic) (used by healthcare organisations) | RDM |
| Language | Basic | ISO 639-1 code | Name | STD |
| CountryTranslation | Basic (owned by Country) | ID | → Country, → Language, Label, Description (H09) | RDM, STD |
| ProductClassificationTranslation | Basic (owned by ProductClassification) | ID | → ProductClassification, → Language, Label, Description (H09) | RDM, STD |
| DosageFormTranslation | Basic (owned by DosageForm) | ID | → DosageForm, → Language, Label, Description (H09) | RDM, STD |
| SpecialtyTranslation | Basic (owned by Specialty) | ID | → Specialty, → Language, Label, Description (H09) | RDM, STD |
| SourceCodeMapping | Basic | ID | SourceSystem, Code set, Source code, Standard code, ValidFrom, ValidTo (H07) | RDM, MAP |
| SourceSystem | Basic | Code | Name, Description (CRM, ERP, ECOM…) | RDM |

Business rules of consuming data products (for example a language required per country) use the
Country and Language code sets; no approved billing country list is kept here.

- **ReferenceDataRequest**: a contribution request (missing code with no sure code, retired code,
  unresolved value, new code set, change): key RequestKey, Status SUBMITTED → IN_REVIEW → ACCEPTED,
  REJECTED or DUPLICATE. Loaded by CONTRIBUTION_INTAKE, reviewed in Contribution review.

## References
| From | To | Role names | Owned (cascade) or lookup |
|---|---|---|---|
| ProductClassification | ProductClassification | Parent / Children | Lookup (hierarchy) |
| Region | Region | Parent / Children (RegionHasParent) | Lookup (hierarchy, UN M49) |
| Country | Region | Region / Countries (CountryHasRegion) | Lookup (sub-region) |
| CountryTranslation, ProductClassificationTranslation, DosageFormTranslation, SpecialtyTranslation | Language | Language | Lookup |
| SourceCodeMapping | SourceSystem | Source system | Lookup |
| Translation and mapping to their code (per code set) | Country, Currency, ProductClassification, SalesChannel | Code | Owned (cascade), one reference per code set, or a polymorphic code (H09) |

## Label glossary
| Concept | Label | Plural | Short form (tabs, columns) |
|---|---|---|---|
| Code set | Code set | Code sets | Code set |
| Code | Code | Codes | Code |
| Translation | Translation | Translations | Translation |
| Source code mapping | Source code mapping | Source code mappings | Mapping |
| Validity | Valid from / Valid to | — | From / To |

## Data quality
- Validations: ValidTo after ValidFrom; one active mapping per (source system, code set, source
  code) at a date; a classification node cannot be its own ancestor; ISO formats (H11).
- Retirement: a code is retired with a ValidTo date, never deleted (temporal) (H12).
- No matching (basic entities).
- Parent from children: none planned (classification level could be computed from the parent:
  lags one load if computed from children; computed from the parent instead).

## Processes
- **Reference change approval** (H05): the steward proposes (new code, retirement, translation,
  mapping), the owner approves or rejects in a workflow task with **email notification**
  Rejection reverts the data (same pattern as GovernanceRules RuleReview).
  Mapping review (2026-12-16, a test run): the owner either sends the mapping back for rework (the
  data reverts, it stays PROPOSED) or rejects it for good: status REJECTED set in the form (validation
  DecisionRejected), recorded by the workflow, so `refdata resolve` says it and tools do not propose it again.
- **Contributions from data quality audits** (2026-12-14): the dq-report skill, run by the owner of
  a consuming data product, pushes what it found missing with the `ReferenceDataContributor` role
  and the job CONTRIBUTION_INTAKE. Missing mappings are loaded as SourceCodeMapping `PROPOSED`
  (ProposedBy, Evidence) and reviewed in *Mapping review* (start from the completed batch, step
  Review the proposed mappings). Missing codes, unresolved source values and other gaps are loaded
  as ReferenceDataRequest `SUBMITTED` and reviewed in *Contribution review*: the request turns
  IN_REVIEW when the steward opens it; the steward sends it to the owner or closes it; the owner
  records the decision (ACCEPTED, REJECTED, DUPLICATE, with a review note), checked before the
  workflow certifies it (validation DecisionRecorded). An accepted request is implemented by the
  steward through the usual change workflow. Only new keys are sent; existing requests and mappings
  are never overwritten. The batch start fires after a REST load (proven 2026-12-14); the steward can
  also start the review from the Contributions folder (action *Start review*).
- **Proposed codes** (2026-12-15): a missing code whose standard code is known (Kosovo → XK) is sent
  as the code itself, Status PROPOSED, with the job CONTRIBUTION_INTAKE; its completed batch starts
  the change workflow of the code set (Country change...), step *Review the proposed records*, then
  the owner's approval (ACTIVE) or rejection. Proposed codes are hidden from the readers, the AI agent
  and the named queries (ACTIVE only). The request remains for what is not a record yet (no sure
  code, a retired code, a new code set). Decision emails of the batch-started workflows go to the
  stewards (the initiator is the technical user dq-contributor).
- **One record per review task** (2026-12-16): every review and change workflow holds one record
  (root entity SINGLE_RECORD), so My tasks shows the record's display card and columns. A workflow
  started by the CONTRIBUTION_INTAKE batch sets its description from the record (step *Describe*:
  "Country XK · Kosovo", "UNRESOLVED_VALUE · CURRENCY · FRF (ERP_FR)", "ERP_FR · COUNTRY · France →
  FR"). Before, a multi-record instance showed only the workflow label ("Contribution review") and
  the reviewer could not tell which records a task held. Known issue, not fixed: each completed batch
  of the job starts the workflows on every record still PROPOSED or SUBMITTED, not only on the
  batch's records, so several loads start duplicate tasks.
- **Cascade to master records**: the approved codes are pushed to the lookup entities of the
  consuming data products (REST load from the ReferenceData named queries). The synchronisation
  job itself is not part of this data product.
- Approver: the ReferenceDataOwner role.

## Navigation
Draft: Quick access (My tasks, Search, Dashboard) · Code sets (one entry per code set, tree for
the classification) · Mappings · Changes in review (badge) · Stewardship (Data in error).

**Trees (2026-11-27):** General › **Geography** opens `RegionBusinessView` as a tree (hierarchy
view on open, roots `Parent IS NULL`, recursive `ChildrenTree` transition): World › continents ›
sub-regions › countries (flags as avatars; `CountriesTab` is a hierarchy transition without its grouping node, collapsed by default, countries sorted by name, with their Translations tab). Pharma › **Product classifications** opens the ATC
tree the same way. Each tree has a flat companion (`RegionListBusinessView`,
`ProductClassificationListBusinessView`) used by global search and the Data in error entries.
**Translations tab** (language flag, label, description; created from the tab with the
translation's stepper) under Country, DosageForm, ProductClassification and Specialty; SourceSystem
keeps its Mappings tab. Drawer icons navy #003B72, except where the colour means a state (Contributions to
review amber #A55E00, data in error red #CE2C31); every form tab has an
icon; Status shown as a badge on the DS-2 tag tokens (Active green #177C52 on #E6F6EB, Proposed
amber #A55E00 on #FFF7C2, Retired neutral #60646C on #F0F0F3) in forms and
tables; ValidFrom, numeric code and technical IDs hidden by default in tables.

Quick access opens with **About ReferenceData** (an `OpenDocumentationAction`, also in the user
menu › Documentation): the application documentation page (`documentationConfig`), in Markdown,
with what the data product is, its code sets, the approval process (REF-006), the classification
hierarchy, how consumers get the data (named queries, MCP, push to the consuming data products,
Data Product browsing), owner and steward, the governance rules applied, links to the entity
documentation (`doc://Entity:…`) and the model diagram `ReferenceData` (code sets coloured by
domain). Field and column documentation keeps coming from the attribute descriptions.

## Dashboards
| Dashboard | Persona (role) | Question | Shows as |
|---|---|---|---|
| Reference data overview (H14) | ReferenceDataSteward, ReferenceDataOwner | How many codes per set, which change soon (validity), which are unmapped | Tile |

## Brand
One look across the company's data products, or one colour per data product on a shared kit.

- Palette: Semarchy DS-2 (light), tokens in `docs/brand/tokens.json` of the toolkit. Title bar navy
  #003B72 with white text, authoring title bar #296EBA, primary `md:blue 900`, secondary
  `md:blueGrey`; the interface stays neutral, status colours only signal a state.
- Kit: library `ReferenceData` (generated flat SVG kit: navy #003B72, sky #4EADF8 glow and accent,
  white): avatar, logo, cover, favicon; navigation icons from `mdi`.
- Record images: library `ReferenceDataIcons` (2026-11-27, presenter feedback "not visual
  enough"). Country flags from flag-icons 7.2.3 (MIT, third-party, flattened; licence in
  `resources/image-libraries/README.md`): square `<iso2>-sq.svg` as the avatar of the Country and
  Country translation cards, 4:3 `<iso2>.svg` as the grid tile image and the Flag field of the
  Country form. Currency icons generated: the `Symbol` in a circle in the kit colours (navy #003B72, #184E86, sky ring #4EADF8),
  `<iso4217>.svg`, as the Currency card avatar, tile and form Icon field; the card text reads
  "Euro (€)". URLs built from the code by SemQL, with an `mdi` fallback (flag-outline, cash) for a
  code without an image. Country and Currency collections allow the grid view and show avatars
  in lists.
- Language flags: the square flag of a representative country (en → gb, sv → se, …) on the
  Language card and on every translation card (`Language.Code`); other code sets show their mdi
  icon as avatar; Region by level (earth, map, marker); classification nodes by level.

## Demo components
| Component | In or Out | Reason |
|---|---|---|
| Application (navigation, business views) | In | Segment 2 is shown in the app (pending H01) |
| Forms and steppers | In | Steward proposes a change live (2.2) |
| Workflows | In | Owner approval with email (2.2, 14.a) |
| Dashboards | In | Overview tile (pending H14) |
| Branding | In | Consistent company look (pending H14) |
| AI readiness and named queries | In | Consumed by APIs, MCP and the other data product (2.4, 6.c) |
| Demo data | In | ISO content and demo classification (H06) |
| Certification job for loads | In | REST loads of the standard content |

## Governance rules applied
Checked on 2026-11-26 against GovernanceRules through MCP (AttributeTypeCatalog, RuleChecklist for domain REFERENCE). Every object implementing a rule cites it in its description (`Rules: <codes>.`); workflows and retention policies, which take no description, cite it in their header comment. Common to every object: META-001 (descriptions), META-002 (citations), PRIV-001 and MOD-004 (attribute type and classification in each attribute description), META-005 (owner and steward in each entity description), MOD-001 and MOD-002 (names; standard abbreviations kept: ISO, INN, GTIN, NDC, MPID, RxCUI, HCP, HCO).

| Rule | Level | Status | Where |
|---|---|---|---|
| AI-001, SEC-002 | MUST | Implemented | Role ReferenceDataAgent (agent's own technical user, read only); named queries with AI agent instructions |
| AI-002 | MUST | Implemented | Row filters of ReferenceDataAgent on in-force records (Status ACTIVE, or Active for lookups) |
| AI-003 | MUST | Implemented | ReferenceDataAgent is read only: data changes go through people (steppers, workflows) |
| SEC-001 | MUST | Implemented | Grants derived from the persona table, described per role |
| SEC-004 | MUST | Implemented | Approval tasks cannot be assigned to the workflow initiator (assignee condition) |
| STW-001 | MUST | Implemented | ReferenceDataSteward: errors, duplicates, stewardship folder, My tasks |
| DQ-001 | MUST | Implemented | Mandatory attributes, conditional validations |
| DQ-003 | MUST | Implemented | Format validations with the AttributeTypeCatalog patterns |
| DQ-008 | MUST | Implemented | Date attributes typed Date |
| REF-001, REF-002, REF-003 | MUST | Implemented | Country, Currency, Language code sets with ISO format validations |
| REF-004 | MUST | Implemented | Country.ApprovedForBusiness and ApprovedForBusinessFrom (BR, CN, IN not approved in the demo data); exposed in the Countries named query |
| REF-006 | MUST | Implemented | Every code set: new codes PROPOSED, activated by the data owner through its approval workflow (ReferenceChange, MappingReview and one `<CodeSet>Change` workflow per other code set); historized |
| REF-005 | SHOULD | Implemented | Shared code sets are reference entities; lists of values only for internal statuses |
| RET-003 | MUST | Implemented | ReferenceRetention covers source data and errors |
| MDM-001 | MUST | Implemented | SourceCodeMapping keeps the source code per source system |
| MOD-003 | SHOULD | Not applied (proposed) | Boolean `Active` of the pushed lookups kept for the ReferenceData push contract |
| META-004 | SHOULD | Partly applied | Source stated on entities and generated attributes, not on every attribute |

## Hypotheses
| Id | Suggestion | Status | Decided by |
|---|---|---|---|
| H01 | A separate ReferenceData data product serving the business data products | accepted | user 2026-11-26 (split of the 360 data products, |
| H02 | One entity per code set (option A) rather than a generic code-set model (option B) | accepted | user 2026-11-26 |
| H03 | All entities basic (authored, no matching) | accepted | user 2026-11-26 |
| H04 | Roles semarchyAdmin, ReferenceDataSteward, ReferenceDataOwner and ReferenceDataReader | accepted | user 2026-11-26 (D06, D10, D15) |
| H05 | Publishers RDM (app) and STD (standard content load); approval workflow with email on every change | accepted | user 2026-11-26 |
| H06 | Code sets: Country, Currency, Language, SalesChannel, for Customer360 Specialty and HcoType, and for Product360 ProductClassification (ATC-style hierarchy, 3 levels, illustrative subset), DosageForm, RouteOfAdministration, UnitOfMeasure; ISO content for country, currency, language; demo lists for the pharma code sets (licences of ATC and EDQM to check) | accepted | user 2026-11-26 |
| H07 | Source code mappings authored in the app (RDM), optionally loaded (MAP); one mapping entity for every code set | accepted | user 2026-11-26 |
| H08 | Named queries for consumers (codes by set, mappings by source, classification tree); loads by semarchyAdmin (no separate integration role) | accepted | user 2026-11-26 |
| H09 | Translations in one entity per code set (typed references) rather than one polymorphic translation entity | accepted | user 2026-11-26 |
| H10 | No approved billing country list (business rules of the consuming data products) | accepted | user 2026-11-26 (D11) |
| H11 | Validations listed in Data quality | accepted | user 2026-11-26 |
| H12 | Temporal: validity dates and retirement, no deletion | accepted | user 2026-11-26 |
| H13 | The agent of the cross-data-product graph test (6.c) signs in with its own user holding the read-only role | accepted | user 2026-11-26 |
| H14 | Shared brand kit and an overview dashboard | accepted | user 2026-11-26 |
| H15 | Design checked against GovernanceRules (RuleChecklist for domain REFERENCE_DATA, classifications, attribute types) and rule codes cited | accepted | user 2026-11-26 |

## Decision log
- 2026-11-24: Item answers of 19–23 Nov checked: no change to the scope of this data product; 10.a and 14.c notes added to the purpose. Still pending validation.
- 2026-11-26: Split of the 360 data products: ReferenceData serves Product360 (pharma code sets) and Customer360; enrichment (2.3) no longer shown here; relation with RDM shown in segment 3; roles semarchyAdmin / ReferenceDataSteward / read-only (user,.
- 2026-11-26: ReferenceDataOwner approves reference changes (D10); Specialty and HcoType code sets added for the Customer360 HCO / HCP domain (D13); no billing country list since rule B1 is the Product360 rule (D11) (user).
- 2026-11-26: ReferenceDataReader role (D15); the HCO / HCP and product domains are linked through product distributors, not through reference data (user D18, D19).
- 2026-11-26: Hypothesis gate closed (user): one entity per code set, all basic, typed translations, one mapping entity (H02, H03, H07, H09); ISO content, Customer360 and illustrative pharma code sets (H06); validations, temporal without deletion, approval of every change by the ReferenceDataOwner with email (H05, H11, H12); named queries, agent with ReferenceDataReader, brand kit and overview dashboard, governance check (H08, H13, H14, H15).
- 2026-11-26: Synchronisation to the 360 data products explained, not shown live; at least one hierarchy shown on reference data (ProductClassification, 3 levels) (user, X02).
- 2026-11-26: Implementation scope (user): typed translations only for the 4 code sets shown or used by Product360 multilingual (CountryTranslation, ProductClassificationTranslation, DosageFormTranslation, SpecialtyTranslation); ReferenceDataOwner approval workflows on ProductClassification (with its translations, shown in 2.2) and on SourceCodeMapping only, the other code sets edited by the ReferenceDataSteward without workflow (historised) (H05, H09 narrowed).
- 2026-11-26: Implemented (build and lint clean, not deployed). Differences from the design: the 'one active mapping per source code at a date' validation is not implemented (needs a cross-record check; to add with a unique key or a named-query check if needed); the classification level is computed from the code length (ATC-style) rather than from the parent, so it never lags a load; named queries are ClassificationTree, MappingsBySource and Countries (a named query has one root entity, so no generic 'codes by set').
- 2026-11-26: Governance pass against GovernanceRules (user): every code set goes through an approval workflow (REF-006), country eligibility added (REF-004), dedicated ReferenceDataAgent role with in-force filters (SEC-002, AI-002), approvals never assigned to the initiator (SEC-004), rule codes cited in every implementing object (META-002). SHOULD not applied: MOD-003 (Active), META-004 partly (proposed, to confirm).
- 2026-11-27: Second round (user): UN M49 geography: entity Region (basic, M49 code, Level, PROPOSED by default, RegionChange approval workflow per REF-006, M49 format validation DQ-003), RegionHasParent and CountryHasRegion; 14 regions loaded and the 31 countries linked; Countries named query returns region and continent. Hierarchy views enabled on Region and ProductClassification with flat companions; Translations tabs under the translated code sets; language flags; polish of every screen (tab icons, status badges, drawer colours, avatars and subtitles, lean columns). Region and Country reloaded alone (natural keys).
- 2026-11-30 (user, direct model edits): **Geography tree with countries**: `CountriesTab` of `RegionBusinessView` becomes a hierarchy transition (`enableHierarchy`, no grouping node, collapsed by default, sorted by name), so the tree reads World › continent › sub-region › country with the flags; Translations tab added under the country of the tree (same as `CountryBusinessView`). No model change on Country (the existing CountryHasRegion reference). **ATC classification, 5 WHO levels**: `ComputeLevel` maps the code length 1/3/4/5/7 to levels 1 to 5; display card subtitles use the WHO level names (anatomical main group, therapeutic, pharmacological and chemical subgroup, chemical substance); `ClassificationTree` named query extended to 5 levels with the node description. Data: 8 level-3/4 nodes added (A02BC, A10BA, C09AA, C10AA, J01CA, M01AE, R03A, R03AC) and 11 chemical substances (A02BC01, A02BC05, A10BA02, C09AA03, C09AA05, C10AA01, C10AA05, J01CA04, M01AE01, N02BE01, R03AC02), the INNs of the Product360 products; official WHO names for A02B, M01 and M01A; one-sentence description on every node; FR/DE/ES/IT translations of the new nodes (existing translations unchanged). N02BX kept *Proposed* (demo 2.2), now level 4. Deployed on REFERENCE_DATA without reset; 41 classification nodes and 76 translations loaded (N02BX reloaded unchanged to recompute its level). Product360 not changed: its classification copy and the product codes stay at level 3/4 until a push (see the demo-data README).
- 2026-11-27: In-app documentation pass (user, DOC-CONVENTION.md): `documentation` (Markdown) generated by `tools/gen_docs.py` from the descriptions and the model facts on the 17 entities, 97 attributes, 12 references and their 12 foreign attributes, each cited rule code linked to its page in the GovernanceRules app ("CODE: title", in-force view); `description` unchanged (MCP, catalog). "About ReferenceData" home enriched: every code set linked, hierarchies linked to their references and validation, named queries with their parameters, rules applied regenerated as links. `allowDataQualityDocumentation` / `allowEnrichmentDocumentation` added on ReferenceDataOwner, ReferenceDataReader and ReferenceDataAgent. Deployed on REFERENCE_DATA, no reload.
- 2026-12-14: Made independent of the demo it was built for: roles renamed from the prefixed demo names to `ReferenceDataOwner`, `ReferenceDataSteward`, `ReferenceDataReader`, `ReferenceDataAgent`; descriptions no longer name the demo data products; life-sciences code sets kept as an illustrative extension (user).
- 2026-12-14: Contribution model (user, hybrid): entity ReferenceDataRequest (LOVs ContributionKind, ContributionStatus), job CONTRIBUTION_INTAKE, workflow ContributionReview, batch start on MappingReview, attributes ProposedBy and Evidence on SourceCodeMapping, role ReferenceDataContributor, Contributions folder. Batch start after a REST load proven on the tenant.
- 2026-12-15: Contributions create the object (user): missing codes are loaded as the code itself (PROPOSED) and start the change workflow of the code set from the CONTRIBUTION_INTAKE batch; Reader filtered to ACTIVE; request status set by the review (IN_REVIEW on open, decision checked on close); Start review action; decision emails to the stewards.
- 2026-12-15: Approvals checked: the approval stepper activates a record only when the owner opens it, so an approval from the list left it PROPOSED. Every Approve transition (12 change and review workflows) now checks DecisionApplied (Status ACTIVE or RETIRED) and blocks otherwise; the request stepper gains a Decision step (edit only) so that the owner can set the status and the review note.
- 2026-12-15: Owner can write the code sets under approval (a test run replay): with READ only, the owner could not open a record in the approval step, so ApproveChange never ran. ReferenceDataOwner gets READ_WRITE and checkout on the 10 code sets with a change workflow; writes still go only through the workflows.
- 2026-12-22: Brand aligned with the Semarchy DS-2 palette (toolkit `docs/brand/tokens.json`): replaces the "Quiet Harbor" kit (lime accent, light-green secondary); kit and currency icons redrawn in navy and sky (country flags unchanged: third-party), status badges on the DS-2 tag tokens (Country and DosageForm forms now show Active in green like the other code sets), drawer icons navy except where the colour means a state, model diagram groups: General navy, Customer teal, Pharma steel, Mappings neutral, requests grey.

## Lookup by the consumer data products (14 Dec 2026)

Mappings stay in ReferenceData: consumer data products never copy them. They hold a read-only copy
of the code tables only (Code, Name) and ask ReferenceData for each source value at certification,
through REST client enrichers (sdp-reference-data plugin, `lookup-bundle.mjs`).

- Named query `ResolveSourceCode` (source, codeSet, value): the standard code of an ACTIVE, valid
  mapping; no record otherwise. REST client `RefDataResolveMapping`.
- Named queries `SuggestCountry`, `SuggestCurrency` (value): the ACTIVE code whose code, ISO3, name
  or translated label matches (case ignored), with `ExactCode` when the value is the code itself.
  REST clients `RefDataSuggestCountry`, `RefDataSuggestCurrency`. A suggestion tells a missing
  mapping (a code matches) from a missing code (nothing matches).
- The REST clients authenticate with an API key of the role ReferenceDataReader (header `API-Key`).
- ContributionKind gains `NEW_CODE_SET`: a consumer needs a list that ReferenceData does not hold.
- In the consumer, three PRE_CONSO validations reject a record per case: code set missing, value
  missing, mapping missing. Once ReferenceData approves the contribution, `refdata.mjs resubmit`
  sends the rejected records again.
- Limits: accents are compared as written (Espana does not match España); a value that is neither a
  code, an ISO3 code, a name nor a translation (UK) comes back as value missing, and the steward
  decides between a new code and a mapping.
