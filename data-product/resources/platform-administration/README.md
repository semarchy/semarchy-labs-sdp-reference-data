(c) Semarchy 2026

# Platform administration for ReferenceData

Platform roles that the ReferenceData data product expects on the target tenant. Create them before the first deployment. You need a platform administrator to do it.

| File | Role | What it is for |
|---|---|---|
| `roles/ReferenceDataOwner.json` | `ReferenceDataOwner` | Data owner: approves or rejects classification and mapping changes (Reference change, Mapping review); never approves its own request |
| `roles/ReferenceDataSteward.json` | `ReferenceDataSteward` | Maintains code sets, translations and mappings; loads reference data through the REST API (integration role) |
| `roles/ReferenceDataReader.json` | `ReferenceDataReader` | Read-only business users (records in force only) |
| `roles/ReferenceDataAgent.json` | `ReferenceDataAgent` | Read-only role of AI agents reading through MCP, with their own technical user |
| `roles/ReferenceDataContributor.json` | `ReferenceDataContributor` | Proposes missing codes and source code mappings through the REST API (integration role; used by the reference-data skill and dq-report) |

Create each role from this folder with the Platform CLI:

```bash
sem dm admin roles set ReferenceDataOwner       -i roles/ReferenceDataOwner.json
sem dm admin roles set ReferenceDataSteward     -i roles/ReferenceDataSteward.json
sem dm admin roles set ReferenceDataReader      -i roles/ReferenceDataReader.json
sem dm admin roles set ReferenceDataAgent       -i roles/ReferenceDataAgent.json
sem dm admin roles set ReferenceDataContributor -i roles/ReferenceDataContributor.json
```

The roles carry no platform privileges (all `DENIED`): what each role can do on the data comes from the privilege grants of the data product (`src/ReferenceData/privilege_grants`). Role names are case-sensitive and must match exactly.

Then assign the roles to users with `sem dm admin users assign <user> <Role>` or through your identity provider's role mapping. A role's `emails` list only sets notification addresses: it does not give anyone the role. For AI agents, use a dedicated user that holds only `ReferenceDataAgent`.
