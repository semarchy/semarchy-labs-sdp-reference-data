# Codes in a consumer data product

Part of the reference-data skill ([SKILL.md](../../SKILL.md)). `<plugin>` is the sdp-reference-data plugin folder; helper: `node <plugin>/tools/refdata.mjs`.

## 3. Codes in a consumer data product: lookup, never a copy of the mappings

Mappings live **only** in ReferenceData. A consumer data product never copies them, never hard-codes
a translation, and holds only a read-only copy of the code table itself (Code, Name). At
certification, REST client enrichers ask ReferenceData for the code of each source value, and each
record whose value cannot be resolved is **rejected** with the reason, until ReferenceData decides.

**When**: after the data quality report, not in the first iteration. The first iteration keeps the
coded fields as the sources send them; the audit (dq-report, reference checks) measures their gap
with the code sets and proposes the missing mappings and codes; the lookup is built once the owner
keeps the reference ticket, on the code sets the data really uses. Build it up front only when the
user asks for it.

Per coded attribute `<A>` (for example Country):

| In the consumer | Role |
|---|---|
| `Src<A>` | the value as the source sent it; loads fill only this |
| `Ref<A>` (reference to the copy, `FID_Ref<A>`) | the standard code found |
| `<A>Suggestion` | technical: a code whose code or name matches the value |
| `Lookup<A>Mapping` | REST client `RefDataResolveMapping`: the ACTIVE mapping of the record's source system → `Ref<A>` |
| `Suggest<A>Code` | REST client `RefDataSuggest<Entity>`, when no mapping: the value is the code itself → `Ref<A>`; another match → `<A>Suggestion` |
| copy entity `<Entity>` (Code, Name, `copyFields`: Country's ApprovedForBusiness for REF-004) | loaded by `refdata.mjs copy-codes`, publisher REFDATA, certified before the consumer entity; read for every role, create/update for the loading role |

Three PRE_CONSO validations reject the record and say what to do:

| Validation | Case | Contribution to make |
|---|---|---|
| `<A>CodeSetMissing` | ReferenceData has no such list (no Incoterm code set) | `request --kind NEW_CODE_SET --subject <CODE_SET>` |
| `<A>ValueMissing` | the list exists, no code matches (no Canada in Country) | `propose-code` when the code is known (Canada → CA), else `request --kind MISSING_CODE`; a mapping if the value is a known code written differently (UK for GB) |
| `<A>MappingMissing` | the code exists, the source system has no mapping for this value (ERP_CA `CAN` → CA) | `propose-mapping` |

Steps:
1. Write a spec (data product, entity, publisher → source system, lookups) and generate the
   bundle: `node <plugin>/tools/lookup-bundle.mjs spec.json --check-tenant` (the header of the
   script documents the spec; `--check-tenant` turns a list absent from ReferenceData into the
   CodeSetMissing case). Apply it with `sdp-bridge apply <bundle> --data-product-folder src/<DP> --merge`,
   add the copy entities to the job before the consumer entity, build.
2. The tenant needs the REST clients (once per tenant): an API key of the role
   `ReferenceDataReader`, created by the user and never printed, then
   `refdata.mjs clients --key-file <file> --yes`. ReferenceData must be deployed with the named
   queries `ResolveSourceCode` and `Suggest<Entity>`.
3. After the deploy, one copy per code set, with the fields the generator prints:
   `refdata.mjs copy-codes --entity Country --fields Code,Name,ApprovedForBusiness --to <DL> --yes`
   (a 403 right after a role assignment is retried: the assignment takes about 2 minutes to apply).
   Each lookup cites the rule of its code set: COUNTRY REF-001, CURRENCY REF-002, LANGUAGE REF-003.
   (again whenever ReferenceData approves new codes).
4. Rejected records: read them in the application (source errors) or with `dq-report`, make the
   contributions of § 2. When ReferenceData has approved them: `refdata.mjs resubmit --to <DL>
   --entity <E> --yes` sends the rejected records again with their publisher and source ID; the
   lookup runs again and they pass. Semarchy documents no stepper that reopens a rejected source
   record: the correction of a lookup rejection is the decision in ReferenceData, then `resubmit`
   (or a new load from the source). Never fix `Ref<A>` by hand in the consumer.

No enricher cache: a cached "no mapping" would keep rejecting a value after its mapping is
approved. The lookup enrichers fail the job when ReferenceData cannot be reached, rather than
rejecting good records.
