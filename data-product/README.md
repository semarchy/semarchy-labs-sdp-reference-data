(c) Semarchy 2026

# Reference Data

Reference data management data product: country, currency, language, sales channel, healthcare professional specialty, healthcare organisation type, and the pharma code sets (product classification hierarchy, dosage form, route of administration, unit of measure), with translations, validity dates and source code mappings. The steward maintains the code sets; new classification nodes and mappings go through the data owner's approval (*Reference change* and *Mapping review* workflows). Approved codes feed the consuming data products.

| Folder | Content |
|---|---|
| [src/ReferenceData](./src/ReferenceData) | Data product source (SEML), POSTGRESQL |
| [resources/demo-data](./resources/demo-data/README.md) | Demo data (CSV and REST payload) and its build script |
| [resources/dashboards](./resources/dashboards/ReferenceDataAnalytics) | Reference data overview dashboard (Dashboard Builder) |
| [resources/image-libraries](./resources/image-libraries/README.md) | Image library `ReferenceData` |
| [DESIGN.md](./DESIGN.md) | Validated design and decision log |

Roles: semarchyAdmin, ReferenceDataSteward, ReferenceDataOwner, ReferenceDataReader, ReferenceDataAgent, ReferenceDataContributor (proposes missing mappings and codes from data quality audits, reviewed in the *Contribution review* and *Mapping review* workflows). Named queries for consumers and AI agents: ClassificationTree, MappingsBySource, Countries.
