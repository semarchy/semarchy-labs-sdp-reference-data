#!/usr/bin/env node
// Generates, for a consumer data product, the lookup of its coded attributes in the ReferenceData
// data product. Mappings stay in ReferenceData and are never copied: a REST client enricher asks
// ReferenceData for the standard code of each source value at certification time.
//
//   node <plugin>/tools/lookup-bundle.mjs <spec.json> [--out .sdp/bundles/refdata-lookup.yaml] [--check-tenant]
//   then: node <sdp-data-product>/tools/sdp-bridge.mjs apply <out> --data-product-folder src/<DP> --merge
//
// Per looked-up attribute <A> of entity <E>, the bundle adds:
//   Src<A>            the value exactly as the source sent it (loads fill it, nothing changes it)
//   Ref<A>            reference to the local copy of the code table (FID_Ref<A>): the code found
//   <A>Suggestion     technical: the code whose code or name matches the value
//   Lookup<A>Mapping  REST client enricher RefDataResolveMapping: the ACTIVE mapping of the record's
//                     source system writes the standard code into Ref<A>
//   Suggest<A>Code    REST client enricher RefDataSuggest<CodeSetEntity>, only when no mapping:
//                     Code -> <A>Suggestion, ExactCode (the value is the code itself) -> Ref<A>
//   (no SemQL enricher: SemQL enrichers run before REST ones, one that depends on a REST enricher
//    makes the build report a cycle)
//   3 PRE_CONSO validations, one per rejection case, so that the error says what to do:
//     <A>CodeSetMissing  the list does not exist in ReferenceData (request a NEW_CODE_SET)
//     <A>ValueMissing    the list exists, no code matches the value (request a MISSING_CODE)
//     <A>MappingMissing  a code matches the value, but this source system has no ACTIVE mapping
//                        for it (propose the mapping); the record passes once it is approved
//   and, unless it exists, the local copy entity (Code, Name) of the code table, loaded by
//   `refdata.mjs copy-codes` (publisher REFDATA), never edited in the consumer.
// No cache on the enrichers: a cached "no mapping" would hide a mapping approved later.
//
// spec.json:
// { "dataProduct": "SupplierHub", "entity": "Supplier", "prefix": "SH",
//   "sourceSystem": { "ERPFR": "ERP_FR", "ERPDE": "ERP_DE" },   // publisher code -> SourceSystem code
//   "lookups": [
//     { "attribute": "Country",  "codeSet": "COUNTRY",  "codeSetEntity": "Country",  "copyEntity": "Country",  "codeLength": 2,
//       "copyFields": [{ "name": "ApprovedForBusiness", "dataType": "Boolean", "rules": "REF-004" }] },
//     { "attribute": "Currency", "codeSet": "CURRENCY", "codeSetEntity": "Currency", "copyEntity": "Currency", "codeLength": 3 },
//     { "attribute": "Incoterm", "codeSet": "INCOTERM", "codeSetMissing": true } ] }
// rules: the rule each lookup cites, by code set (COUNTRY REF-001, CURRENCY REF-002, LANGUAGE REF-003,
// else REF-005), or "rules" on the lookup. copyFields: more attributes of the code set copied with
// Code and Name (Country's ApprovedForBusiness for REF-004); default for COUNTRY: ApprovedForBusiness.
// --check-tenant: asks REFERENCE_DATA whether each codeSetEntity exists (sdp-toolkit.config.json),
// and turns a missing one into codeSetMissing.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { loadConfig, getKey, semToken, semTarget } from './toolkit-config.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const fail = (m) => { console.error(m); process.exit(2); };
const specFile = argv.find((a) => !a.startsWith('--') && a.endsWith('.json'));
if (!specFile) fail('usage: lookup-bundle.mjs <spec.json> [--out file] [--check-tenant]');
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
for (const k of ['dataProduct', 'entity', 'lookups']) if (!spec[k]) fail(`spec: ${k} is required`);
const DP = spec.dataProduct, E = spec.entity, P = (spec.prefix || DP.slice(0, 2)).toUpperCase();
const srcFolder = path.join(spec.folder || `src/${DP}`);

if (argv.includes('--check-tenant')) {
  const C = loadConfig(); const host = semTarget(C, 'referentials').url; // ReferenceData: referentials.url, else tenant.url const dl = getKey(C, 'referenceData.dataLocation');
  if (!host || !dl) fail('--check-tenant needs referentials.url (or tenant.url) and referenceData.dataLocation in sdp-toolkit.config.json');
  const token = semToken('referentials'); // stops when the sem profile is signed in to another tenant
  for (const l of spec.lookups) {
    if (l.codeSetMissing || !l.codeSetEntity) { l.codeSetMissing = true; continue; }
    const r = await fetch(`${host}/dm/api/rest/query/${dl}/${l.codeSetEntity}/GD?$limit=1`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) { l.codeSetMissing = true; console.error(`${l.codeSetEntity}: not in ${dl} (HTTP ${r.status}): ${l.attribute} is generated as a missing code set`); }
  }
}

const phys = (s) => s.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 30);
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const sysMap = Object.entries(spec.sourceSystem || {});
const sourceExpr = sysMap.length ? `CASE PublisherID ${sysMap.map(([p, s]) => `WHEN ${q(p)} THEN ${q(s)}`).join(' ')} ELSE PublisherID END` : 'PublisherID';
const ent = `${DP}.entities.${E}.${E}`;
// a test run: a merge renamed the physical column of an attribute the model already had (SRCCOUNTRY ->
// SH_SRC_COUNTRY) and shortened it: a deployed model then loses the column's data. An attribute that
// exists in the entity keeps its physicalName, and its length never shrinks.
const entityFile = fs.existsSync(srcFolder) ? fs.readdirSync(srcFolder, { recursive: true }).map(String).find((f) => path.basename(f) === `${E}.Entity.seml`) : null;
const entityText = entityFile ? fs.readFileSync(path.join(srcFolder, entityFile), 'utf8').replace(/\r\n/g, '\n') : '';
function existingAttr(name) {
  const m = new RegExp(`^(\\s*)(?:- )?_name: ['"]?${name}['"]?\\s*$`, 'm').exec(entityText); if (!m) return null;
  const block = entityText.slice(m.index).split('\n').slice(1, 25); const out = {};
  for (const l of block) {
    if (/^\s*- /.test(l) || /_name:/.test(l)) break;
    const k = /^\s*(physicalName|length):\s*['"]?([\w]+)/.exec(l); if (k) out[k[1]] = k[2];
    const d = /^\s*description:\s*(?:'((?:[^']|'')*)'|"((?:[^"\\]|\\.)*)"|([^'"|>].*))\s*$/.exec(l);
    if (d) out.description = d[1] != null ? d[1].replace(/''/g, "'") : d[2] != null ? JSON.parse(`"${d[2]}"`) : d[3].trim();
  }
  return out;
}
// rehearsal 18 Dec: the merge replaced the description of an attribute the model already had
// (SrcCountry lost its classification and its MOD-006 citation) and widened it from 30 to 100.
// An existing attribute keeps its description, with the rule codes of the lookup added to its
// "Rules:" list, and keeps its length.
const mergeRules = (desc, rules) => {
  const add = rules.split(/,\s*/).filter(Boolean);
  const m = /Rules:\s*([^.]*)\.?\s*$/.exec(desc);
  if (!m) return `${desc.replace(/\s*$/, '')}${/[.]$/.test(desc.trim()) ? '' : '.'} Rules: ${add.join(', ')}.`;
  const have = m[1].split(/,\s*/).filter(Boolean);
  return `${desc.slice(0, m.index)}Rules: ${[...new Set([...have, ...add])].join(', ')}.`;
};
const attr = (name, label, length, description, extra = {}, rules = null) => {
  const ex = existingAttr(name);
  if (ex?.description) description = rules ? mergeRules(ex.description, rules) : ex.description;
  return { _type: 'EntityAttribute', _name: name, label, physicalName: ex?.physicalName ?? phys(`${P}_${name}`), dataType: 'String', length: Number(ex?.length) || length, description, ...extra };
};

const docs = [];
const attributes = [];
const RULE = { COUNTRY: 'REF-001', CURRENCY: 'REF-002', LANGUAGE: 'REF-003' };
for (const l of spec.lookups) {
  // the code set names the rule: without it every lookup fell back to one rule
  l.codeSet ??= l.codeSetEntity ? String(l.codeSetEntity).replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase() : undefined;
  l.rules ??= RULE[l.codeSet] || 'REF-005';
  l.copyFields = (l.copyFields ?? (l.codeSet === 'COUNTRY' ? [{ name: 'ApprovedForBusiness', dataType: 'Boolean', rules: 'REF-004' }] : [])).map((f) => (typeof f === 'string' ? { name: f } : f));
}
for (const l of spec.lookups) {
  const A = l.attribute, cs = l.codeSet, len = l.codeLength || 20;
  attributes.push(attr(`Src${A}`, `Source ${A.toLowerCase()}`, l.sourceLength || 100,
    `${A} exactly as the source system sent it; never changed in this data product. Looked up in the ReferenceData ${cs} code set. Rules: ${l.rules}, META-004.`, {}, `${l.rules}, META-004`));
  if (!l.codeSetMissing)
    attributes.push(attr(`${A}Suggestion`, `${A} suggestion`, len, `${cs} code whose code or name matches the source value when no mapping resolves it (REST client RefDataSuggest${l.codeSetEntity}): a suggestion means the mapping is missing. Never the code of the record. Technical.`, { searchable: false }));
  else
    attributes.push(attr(`Ref${A}`, A, len, `Standard ${cs} code. Empty until ReferenceData holds a ${cs} code set: the records are rejected meanwhile. Rules: ${l.rules}.`));
}
docs.push({ _package: `${DP}.entities.${E}`, _type: 'Entity', _name: E, attributes });

for (const l of spec.lookups) {
  const A = l.attribute, cs = l.codeSet, src = `Src${A}`, fid = `FID_Ref${A}`;
  if (l.codeSetMissing) {
  } else {
    const copy = l.copyEntity || l.codeSetEntity;
    const copyFile = path.join(srcFolder, 'entities', copy, `${copy}.Entity.seml`);
    if (!fs.existsSync(copyFile) && !docs.some((d) => d._type === 'Entity' && d._name === copy)) {
      docs.push({ _package: `${DP}.entities.${copy}`, _type: 'Entity', _name: copy, label: copy, pluralLabel: `${copy} list`, physicalTableName: phys(`${P}_${copy}`), entityType: 'BASIC',
        description: `${copy} code table: read-only copy of the ACTIVE codes of the ReferenceData ${cs} code set (codes, names and the listed attributes only, never the mappings), loaded by refdata.mjs copy-codes with the publisher REFDATA. Never edited here: changes are made and approved in ReferenceData. Rules: ${l.rules}.`,
        historizeGolden: false, historizeMaster: false, enableDelete: false, primaryKey: `${DP}.entities.${copy}.${copy}.Code`, sourceIdGeneration: { mode: 'MANUAL' },
        attributes: [
          { _type: 'EntityAttribute', _name: 'Code', label: 'Code', physicalName: phys(`${copy.slice(0, 3)}_CODE`), dataType: 'String', length: l.codeLength || 20, mandatory: true, mandatoryValidationScope: 'PRE_CONSO', description: `${cs} code, as in ReferenceData.` },
          { _type: 'EntityAttribute', _name: 'Name', label: 'Name', physicalName: phys(`${copy.slice(0, 3)}_NAME`), dataType: 'String', length: 200, mandatory: true, mandatoryValidationScope: 'PRE_CONSO', description: 'Name, as in ReferenceData.' },
          ...l.copyFields.map((f) => ({ _type: 'EntityAttribute', _name: f.name, label: f.label || f.name.replace(/([a-z])([A-Z])/g, '$1 $2'), physicalName: phys(`${copy.slice(0, 3)}_${f.name.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase()}`.slice(0, 30)), dataType: f.dataType || 'String', ...((f.dataType || 'String') === 'String' ? { length: f.length || 100 } : (f.dataType === 'Boolean' ? { length: 1 } : {})), description: `${f.name}, as in ReferenceData.${f.rules ? ` Rules: ${f.rules}.` : ''}` }))] });
      // a display card, or the build refuses the entity ("must define at least one display card", a test run)
      // the full card: sem-design 2.3.0 refuses a card without its image interpreters
      docs.push({ _package: `${DP}.entities.${copy}.display_cards`, _type: 'DisplayCard', _name: `${copy}DisplayCard`, entity: `${DP}.entities.${copy}.${copy}`, default: true,
        primaryTextExpression: 'Name', secondaryTextExpression: 'Code',
        primaryImageValueInterpreter: 'LITERAL', avatarImageSourceType: 'URL', primaryImageAlign: 'MIDDLE_CENTER', primaryImageMode: 'FIT', primaryImageFallbackValueInterpreter: 'LITERAL',
        primaryImageFallbackSourceType: 'URL', avatarImageValueInterpreter: 'LITERAL', primaryImageSourceType: 'URL', avatarImageAlign: 'MIDDLE_CENTER', avatarImageMode: 'FIT' });
    }
    docs.push({ _package: `${DP}.references`, _type: 'Reference', _name: `${E}HasRef${A}`, label: `${A} of the ${E.toLowerCase()}`, physicalName: phys(`FK_${P}_REF_${A}`),
      description: `Standard ${cs} code found in ReferenceData for the source value Src${A}. Rules: ${l.rules}, MOD-002.`, deletePropagation: 'RESTRICT', validationScope: 'PRE_CONSO', oneToMany: false,
      fromEntity: ent, fromRoleName: `${E}sByRef${A}`.slice(0, 60), fromRoleLabel: E, fromRolePluralLabel: `${E}s`,
      toEntity: `${DP}.entities.${copy}.${copy}`, toRoleName: `Ref${A}`, toRoleLabel: A, toRolePhysicalName: phys(`FR_${P}_${A}`),
      foreignAttribute: { _type: 'ForeignAttribute', _name: `Ref${A}`, label: A, entity: ent, physicalName: phys(`FR_${P}_${A}`), description: `Standard ${cs} code found in ReferenceData.` } });
    const rest = (name, label, description, client, inputs, outputs, condition, after) => ({ _package: `${DP}.entities.${E}.enrichers`, _type: 'RestClientEnricher', _name: name, entity: ent, label, description,
      enricherExecutionScope: 'PRE_CONSO', condition, pluginId: client, pluginInputs: inputs, pluginOutputs: outputs, ...(after ? { afterEnrichers: after } : {}),
      onErrorBehavior: 'FAIL_JOB', numberOfRetry: 1, processingBatchSize: 100, threadPoolSize: 2 });
    const trimmed = `RTRIM(LTRIM(${src}))`;
    docs.push(rest(`Lookup${A}Mapping`, `Look up ${A.toLowerCase()} mapping`,
      `Asks ReferenceData (named query ResolveSourceCode) for the ACTIVE mapping of the source value in the ${cs} code set, for the source system of the record. No cache: a mapping approved later is used at the next load. Fails the job when ReferenceData cannot be reached, rather than rejecting good records. Rules: ${l.rules}, REF-006.`,
      'RefDataResolveMapping', [{ inputName: 'source', expression: sourceExpr }, { inputName: 'codeSet', expression: q(cs) }, { inputName: 'value', expression: trimmed }],
      [{ outputName: 'StandardCode', attributeName: fid }], `${src} IS NOT NULL`));
    const upper = `UPPER(${trimmed})`; // trim and upper case are allowed normalisations: 'eur' is EUR
    docs.push(rest(`Suggest${A}Code`, `Suggest ${A.toLowerCase()} code`,
      `When no mapping resolves the value, asks ReferenceData (named query Suggest${l.codeSetEntity}) for a ${cs} code whose code or name matches it. When the value is the code itself (ExactCode), it becomes Ref${A}; any other match is kept as ${A}Suggestion and means the mapping is missing. Rules: ${l.rules}.`,
      `RefDataSuggest${l.codeSetEntity}`, [{ inputName: 'value', expression: upper }], [{ outputName: 'Code', attributeName: `${A}Suggestion` }, { outputName: 'ExactCode', attributeName: fid }],
      `${src} IS NOT NULL AND ${fid} IS NULL`, [`${DP}.entities.${E}.enrichers.Lookup${A}Mapping`]));
  }
  const val = (suffix, condition, label, description) => docs.push({ _package: `${DP}.entities.${E}.validations`, _type: 'SemQLValidation', _name: `${A}${suffix}`, entity: ent,
    label, description: `${description} Rules: ${l.rules}.`, validationScope: 'PRE_CONSO', validationLabel: label, condition });
  if (l.codeSetMissing) val('CodeSetMissing', `${src} IS NULL`, `No ${cs} list in ReferenceData: request it`,
    `Rejects the record while ReferenceData holds no ${cs} code set. Ask the reference data owner for the list (refdata.mjs request --kind NEW_CODE_SET --subject ${cs}); the record can be sent again once the list exists.`);
  if (!l.codeSetMissing) {
    val('ValueMissing', `${src} IS NULL OR ${fid} IS NOT NULL OR ${A}Suggestion IS NOT NULL`, `${A} value has no ${cs} code: request it`,
      `Rejects the record when no ${cs} code matches Src${A}. Ask for the code (refdata.mjs request --kind MISSING_CODE --subject ${cs}), or propose a mapping when the value is a known code written differently; send the record again once it is approved.`);
    val('MappingMissing', `${src} IS NULL OR ${fid} IS NOT NULL OR ${A}Suggestion IS NULL`, `${A}: mapping missing for this source system`,
      `Rejects the record when a ${cs} code matches Src${A} (${A}Suggestion) but the source system has no ACTIVE mapping for this value. Propose it (refdata.mjs propose-mapping); the record passes when it is sent again after the approval (refdata.mjs resubmit).`);
  }
}
// job tasks and grants for the copies (a test run: the bundle left them to the reader, lint refused the
// grant and the copies were never certified). Patches merged into the existing files (--merge).
const copyNames = [...new Set(spec.lookups.filter((l) => !l.codeSetMissing).map((l) => l.copyEntity || l.codeSetEntity))];
// found by extension anywhere under src/<DP> (folders are jobs/ or certification_jobs/, privilege_grants/ or data_product_priv_grants/)
const ls = (ext) => fs.existsSync(srcFolder) ? fs.readdirSync(srcFolder, { recursive: true }).map(String).filter((f) => f.endsWith(ext)).map((f) => [path.basename(f), fs.readFileSync(path.join(srcFolder, f), 'utf8')]) : [];
const pkgOf = (txt, d) => (txt.match(/^_package:\s*['"]?([\w.]+)/m) || [])[1] || d;
const topName = (txt) => (txt.match(/^_name:\s*['"]?([\w]+)/m) || [])[1];
const has = (txt, name) => new RegExp(`^\\s*-?\\s*_name:\\s*['"]?${name}['"]?\\s*$`, 'm').test(txt);
const jobs = ls('.CertificationJob.seml').filter(([, t]) => t.includes(`entities.${E}.${E}`));
const jobNotes = [];
for (const [f, t] of jobs) {
  const add = copyNames.filter((c) => !has(t, c));
  if (add.length) docs.push({ _package: pkgOf(t, `${DP}.jobs`), _type: 'CertificationJob', _name: topName(t) || f.split('.')[0],
    modelTasks: add.map((c) => ({ _type: 'ModelJobTask', _name: c, _before: E, entity: `${DP}.entities.${c}.${c}`, sourceDataEnrichmentEnabled: true, sourceValidationEnabled: true,
      matchEnabled: true, consolidationEnabled: true, consolidatedDataEnrichmentEnabled: true, postConsoValidationEnabled: true })) });
}
if (!jobs.length) jobNotes.push(`no certification job certifies ${E} yet: add the tasks ${copyNames.join(', ')} before ${E} when you create it`);
// every role reads the copies; the loading role (spec.loadRole, else the roles with integrationWsRole) creates them
const grants = ls('.DataProductPrivGrant.seml');
const loaders = spec.loadRole ? [].concat(spec.loadRole) : grants.filter(([, t]) => /^integrationWsRole:\s*true/m.test(t)).map(([f, t]) => topName(t) || f.split('.')[0]);
for (const [f, t] of grants) {
  const role = topName(t) || f.split('.')[0];
  const add = copyNames.filter((c) => !has(t, c));
  if (add.length) docs.push({ _package: pkgOf(t, `${DP}.privilege_grants`), _type: 'DataProductPrivGrant', _name: role,
    entityPrivGrants: add.map((c) => (loaders.includes(role)
      ? { _type: 'EntityPrivGrant', _name: c, entity: `${DP}.entities.${c}.${c}`, exportAllowed: true, defaultAccessType: 'READ_WRITE', createAllowed: true }
      : { _type: 'EntityPrivGrant', _name: c, entity: `${DP}.entities.${c}.${c}`, exportAllowed: true, defaultAccessType: 'READ' })) });
}
if (!grants.length) jobNotes.push('no privilege grant yet: grant read on the copies to every role, create to the role that runs copy-codes');
else if (!loaders.length) jobNotes.push('no role has integrationWsRole: give "loadRole" in the spec, or copy-codes is refused');

if (!fs.existsSync(path.join(srcFolder, 'publishers', 'REFDATA.Publisher.seml')))
  docs.push({ _package: `${DP}.publishers`, _type: 'Publisher', _name: 'REFDATA', label: 'Reference data copy', active: true, code: 'REFDATA' });

const out = opt('out', '.sdp/bundles/refdata-lookup.yaml');
fs.mkdirSync(path.dirname(out), { recursive: true });
// minimal YAML writer (strings always quoted: SemQL holds ':', '#', quotes)
const scalar = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
function yaml(v, ind = '') {
  if (Array.isArray(v)) return v.map((x) => (x && typeof x === 'object' ? `${ind}- ${yaml(x, ind + '  ').trimStart()}` : `${ind}- ${scalar(x)}`)).join('\n');
  return Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => {
    if (x && typeof x === 'object') return (Array.isArray(x) && !x.length) ? `${ind}${k}: []` : `${ind}${k}:\n${yaml(x, ind + (Array.isArray(x) ? '' : '  '))}`;
    return `${ind}${k}: ${scalar(x)}`;
  }).join('\n');
}
fs.writeFileSync(out, docs.map((d) => yaml(d)).join('\n---\n') + '\n');
const copyL = [...new Map(spec.lookups.filter((l) => !l.codeSetMissing).map((l) => [l.copyEntity || l.codeSetEntity, l])).entries()];
const copies = copyL.map(([c]) => c);
console.log(`${out}: ${docs.length} objects for ${E} (${spec.lookups.map((l) => `${l.attribute}${l.codeSetMissing ? ' [code set missing]' : ''}`).join(', ')})`);
console.log(`next:
  1. node <sdp-data-product>/tools/sdp-bridge.mjs apply ${out} --data-product-folder ${srcFolder.replace(/\\/g, '/')} --merge
  2. included: job tasks ${copies.join(', ') || '-'} before ${E} (${jobs.map(([f]) => f.split('.')[0]).join(', ') || 'no job'}), read on the copies for every role,
     create for ${loaders.join(', ') || 'no role'}${jobNotes.length ? `\n     TO DO: ${jobNotes.join('; ')}` : ''}
  3. loads fill Src<attribute> only (never Ref<attribute>); remove any former code attribute, alias or CASE WHEN translation
  4. build, deploy, then, per copy:
${copyL.map(([c, l]) => `     node <plugin>/tools/refdata.mjs copy-codes --entity ${c} --fields ${['Code', 'Name', ...l.copyFields.map((f) => f.name)].join(',')} --to <data location>`).join('\n')}
  5. REST clients RefDataResolveMapping and RefDataSuggest<Entity> must exist on the tenant (see the reference-data skill)`);
