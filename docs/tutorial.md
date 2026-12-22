# Tutorial: deploy ReferenceData, resolve, propose a mapping, approve, explain

This walkthrough deploys the ReferenceData data product shipped in [data-product/](../data-product/README.md)
with its demo code sets, resolves source values, proposes a missing mapping, has it approved, and
explains why a consumer record was rejected. Allow about 40 minutes, most of it for the one-time
setup of steps 1 to 3.

You need the prerequisites of the [README](../README.md#prerequisites) and a sandbox tenant.
Every command reads the tenant of the `sem` profile set in `tenant.semProfile` (or the active one,
marked `*` by `sem profiles`): check that it is signed in to that tenant (`sem auth login`
otherwise), and sign in again before a long session, as the sign-in is short-lived. When
ReferenceData is on another tenant than your data products, see `referentials.url` in the
[configuration](configuration.md#referentials-on-another-tenant).
`<plugin>` is the folder where Claude Code installed the plugin (the skill finds it itself);
clone this repository to run the setup commands from it. In Claude Code, you can ask for each
step in plain words; the commands are shown so you know what runs.

## 1. Create the roles (administrator, once)

From `data-product/resources/platform-administration/` (see its
[README](../data-product/resources/platform-administration/README.md)):

```bash
sem dm admin roles set ReferenceDataOwner       -i roles/ReferenceDataOwner.json
sem dm admin roles set ReferenceDataSteward     -i roles/ReferenceDataSteward.json
sem dm admin roles set ReferenceDataReader      -i roles/ReferenceDataReader.json
sem dm admin roles set ReferenceDataAgent       -i roles/ReferenceDataAgent.json
sem dm admin roles set ReferenceDataContributor -i roles/ReferenceDataContributor.json
```

Then assign the roles to users (a role's `emails` list only sets notification addresses; it does
not give anyone the role). In a sandbox, give yourself `ReferenceDataSteward`,
`ReferenceDataOwner` and `ReferenceDataContributor`:

```bash
sem dm admin users assign <user> ReferenceDataContributor
```

The review workflows need a steward and an owner; see [configuration](configuration.md#referencedata).

## 2. Deploy the data product

From `data-product/`, build, then deploy to a sandbox data location (here `REFERENCE_DATA`) on a
free datasource:

```bash
sem-design data-product build  --data-product-folder src/ReferenceData --instance-url https://<tenant>.semarchy.net
sem-design data-product deploy --data-product-folder src/ReferenceData \
  --instance-url https://<tenant>.semarchy.net --data-source <datasource> --data-location REFERENCE_DATA
```

With the sdp-data-product plugin you can instead ask Claude Code, from `data-product/`: *"Deploy
ReferenceData to the sandbox data location REFERENCE_DATA"*; it asks for your consent first. Wait
until `sem dm data-locations get REFERENCE_DATA --json` shows `DL_READY`.

## 3. Load the demo code sets

Load `data-product/resources/demo-data/API Import-curl/ReferenceData-demo-data.json` with the REST
loads API (`POST <tenant>/dm/api/rest/loads/REFERENCE_DATA`, action `CREATE_LOAD_AND_SUBMIT`, job
`INTEGRATE_ALL`), once (a second load duplicates the mappings: if `refdata.mjs codes Country`
already returns codes, skip the load): see the [demo data README](../data-product/resources/demo-data/README.md).
It holds 31 countries, 12 currencies, languages, pharma code sets, five source systems (among them
`ERP_FR` and `ERP_DE`) and 32 source code mappings.

Save the context and check it:

```bash
node <plugin>/tools/toolkit-config.mjs set tenant.url https://<tenant>.semarchy.net
node <plugin>/tools/toolkit-config.mjs set referenceData.dataLocation REFERENCE_DATA
node <plugin>/tools/toolkit-config.mjs doctor reference-data
node <plugin>/tools/refdata.mjs status
```

## 4. Look up and resolve

```bash
node <plugin>/tools/refdata.mjs codes Country --fields Code,Name
node <plugin>/tools/refdata.mjs resolve Country D A CH Deutschland FRA --source-system ERP_DE
```

Each value comes back as one of:

- **code**: the value is a standard code (`CH`);
- **mapping ACTIVE**: an approved mapping of that source system translates it (`D` → `DE`,
  `A` → `AT`);
- **suggestion**: a code whose code, name or translation matches (`Deutschland` → `DE`, from the
  German name). A suggestion is a proposal, not a fact;
- **unresolved**: nothing matches.

`FRA` is mapped for `ERP_FR`, not for `ERP_DE`: mappings belong to one source system.

## 5. Propose a missing mapping

In Claude Code: *"Propose the mapping Deutschland → DE for ERP_DE."* The skill shows the dry run,
then sends it once you agree:

```bash
node <plugin>/tools/refdata.mjs propose-mapping --source-system ERP_DE --code-set COUNTRY \
  --source-code Deutschland --standard-code DE --evidence "German country name"
node <plugin>/tools/refdata.mjs propose-mapping --source-system ERP_DE --code-set COUNTRY \
  --source-code Deutschland --standard-code DE --evidence "German country name" --yes
```

The mapping lands as PROPOSED. Existing mappings are never overwritten (the dry run says
`already there` and sends nothing). Mappings cannot be deleted: on a shared sandbox, send a test
proposal only if someone will review it, as the owner can only reject it (status REJECTED, kept). For a value that has no
code at all, `propose-code` proposes the code itself (PROPOSED, reviewed in the change workflow
of the code set), and `request` sends a request (MISSING_CODE, NEW_CODE_SET...) when nothing can
be proposed yet. A 403 means the `ReferenceDataContributor` role is missing.

## 6. Approve it

In the ReferenceData application, the steward finds the proposed mapping in the *Mapping review*
workflow and submits it; the owner approves it, and it becomes ACTIVE. Run the resolve of step 4
again: `Deutschland` now comes back as **mapping ACTIVE**.

## 7. Explain a rejected record (consumer data product)

A consumer data product (for example a Supplier data product) uses the codes through a lookup
generated by `lookup-bundle.mjs` and applied with the sdp-data-product plugin; ask Claude Code:
*"Make the Country and Currency attributes of Supplier look up ReferenceData"* (see
[consumer-lookup](../skills/reference-data/references/recipes/consumer-lookup.md)). A source
record whose value has no ACTIVE mapping is rejected at certification with an error that says
what to do. To see why one record is unresolved:

```bash
node <plugin>/tools/refdata.mjs explain --to <consumer data location> --entity Supplier <source id> --publisher ERP_DE
```

It shows the source value of each lookup, the code it got, its lookup errors, and the mapping
ReferenceData holds for that value with its status. Once the mapping is approved,
`refdata.mjs resubmit --to <consumer data location> --entity Supplier` (dry run, then `--yes`)
sends the rejected records again.

## What next

- Measure the gap between a whole source and the code sets with the data quality report
  ([sdp-dq-report](https://github.com/semarchy/semarchy-labs-sdp-dq-report)).
- Add your own code sets and mappings in the application, or in the demo data build script
  (`data-product/resources/demo-data/tools/build_demo_data.py`).
- Something failed: [troubleshooting](troubleshooting.md).
