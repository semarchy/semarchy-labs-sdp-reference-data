(c) Semarchy 2026

# ReferenceData demo data

Built by `tools/build_demo_data.py` (run it again after a change); publisher **STD**.

| Content | Records |
|---|---|
| Languages (ISO 639-1: en, fr, de, es, it) | 5 |
| Regions (UN M49: world, 4 continents, 9 sub-regions) | 14 |
| Countries (ISO 3166-1 subset, each linked to its M49 sub-region) with FR, DE, ES, IT translations | 31 + 124 |
| Currencies (ISO 4217 subset, with their symbol) | 12 |
| Sales channels, specialties (with translations), healthcare organisation types | 4, 12 + 48, 5 |
| Product classification: WHO ATC, 5 levels, restricted to an illustrative set of substances (codes and names of the WHO ATC index, not the full index), one-sentence description on every node, with translations | 42 + 168 |
| Dosage forms (illustrative list in the style of the EDQM standard terms, not the licensed list) with translations, routes, units | 10 + 40, 6, 8 |
| Source systems and source code mappings | 5, 32 |

ATC content (2026-11-30): anatomical groups A, C, J, M, N, R down to an illustrative set of chemical substances: A02BC01 omeprazole, A02BC05 esomeprazole, A10BA02 metformin, C09AA03 lisinopril, C09AA05 ramipril, C10AA01 simvastatin, C10AA05 atorvastatin, J01CA04 amoxicillin, M01AE01 ibuprofen, N02BE01 paracetamol, R03AC02 salbutamol. The level is computed from the code length (1, 3, 4, 5, 7 characters = levels 1 to 5).


Prepared to show the change workflows:
- classification node **N02BX** is loaded with status *Proposed*: the steward starts the *Reference change* workflow on it and the data owner approves it;
- the mapping DIST_MEDIPHAR / SOL BUV → ORAL_SOLUTION is *Proposed* (*Mapping review* workflow);
- the unit **IU** expires 45 days after the build date: it shows on the overview dashboard (expires within 90 days).

Load: `API Import-curl/ReferenceData-demo-data.json` with the REST loads API (`POST <instance>/dm/api/rest/loads/<DataLocation>`, action CREATE_LOAD_AND_SUBMIT, job INTEGRATE_ALL), as for GovernanceRules. The CSV files in `data-files/` hold the same records, in load order. Load once: translations and mappings have generated IDs, a second load creates duplicates. The code sets have natural keys: a payload holding only some of them (for example Region, then Country) can be loaded again safely.
