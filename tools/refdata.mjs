#!/usr/bin/env node
// Reads and contributes to the ReferenceData data product of a Semarchy tenant: code sets, source
// code mappings and contribution requests. Reads are free; every write is a dry run unless --yes,
// sends only new keys (existing mappings and requests are never overwritten) and lands as a record
// waiting for review (mapping PROPOSED, request SUBMITTED), never as certified data.
//
//   node <plugin>/tools/refdata.mjs status
//   node <plugin>/tools/refdata.mjs codes <Entity> [--filter "<SemQL>"] [--fields Code,Name]
//   node <plugin>/tools/refdata.mjs resolve <Entity> <value>... [--code-set COUNTRY (default: the entity, any case)] [--source-system CRM]
//        [--match-on Name,ISO3] [--code-attribute Code] [--translations CountryTranslation|none]
//        (labels of <Entity>Translation, when that entity exists, also give suggestions: Deutschland -> DE)
//   node <plugin>/tools/refdata.mjs propose-mapping --source-system CRM --code-set COUNTRY --source-code Frankreich
//        --standard-code FR [--evidence "..."] [--by "..."] [--yes]
//   node <plugin>/tools/refdata.mjs propose-code --entity Country --code XK --name Kosovo [--text "..."] [--by "..."] [--yes]
//        the missing code itself, Status PROPOSED, reviewed in the change workflow of the code set (Country
//        change); invisible to consumers until the owner approves it ACTIVE. Refused when the code exists.
//   node <plugin>/tools/refdata.mjs request --kind MISSING_CODE --subject COUNTRY --requesting-data-product Customer360
//        [--proposed-code XK] [--proposed-label Kosovo] [--source-system CRM] [--source-value Kosovo]
//        [--text "..."] [--evidence "..."] [--yes]
//   node <plugin>/tools/refdata.mjs copy-codes --entity Country [--entity Currency] --to <consumer data location>
//        [--fields Code,Name] [--job <job>, default INTEGRATE_ALL or the only INTEGRATE_* job] [--publisher REFDATA] [--yes]
//        copies the ACTIVE codes of a code set (the code table only, never the mappings) into the
//        consumer's local copy entity of the same name (see lookup-bundle.mjs)
//   node <plugin>/tools/refdata.mjs resubmit --to <consumer data location> --entity Supplier [--job INTEGRATE_ALL] [--copies Country,Currency] [--skip-copy-check] [--yes]
//        sends again the source records rejected by the lookup validations (<A>MappingMissing,
//        <A>ValueMissing, <A>CodeSetMissing), with their publisher and source ID, once the mapping
//        or the code is approved in ReferenceData: the lookup runs again at certification
//   node <plugin>/tools/refdata.mjs explain --to <consumer data location> --entity Supplier <source id> [--publisher ERP_FR]
//        why a record is unresolved or rejected: source value of each lookup, the code it got, its
//        lookup errors, and the mapping ReferenceData holds for that value (with its status)
//   node <plugin>/tools/refdata.mjs clients [--code-sets Country,Currency] [--key-file <file>] [--yes]
//        creates or updates, on the tenant, the REST clients of the lookup enrichers:
//        RefDataResolveMapping and RefDataSuggest<Entity>. The API key (role ReferenceDataReader,
//        header API-Key) comes from $REFDATA_LOOKUP_KEY or --key-file and is never printed.
//
// Context: referenceData.dataLocation of sdp-toolkit.config.json (toolkit-config.mjs), on the referentials
// target (referentials.url and referentials.semProfile, else tenant.url and tenant.semProfile). The consumer
// data locations (--to of copy-codes, resubmit, explain) and the REST clients (clients) are on tenant.url.
// Token: `sem auth token` (never printed). Writes need the ReferenceDataContributor role (or steward).
import { execSync } from 'node:child_process';
import { loadConfig, getKey, semToken, semTarget, semFlags, httpErrorLine } from './toolkit-config.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = (k) => argv.includes(`--${k}`);
const pos = argv.filter((x, i) => !x.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && !['yes'].includes(argv[i - 1].slice(2))));
const fail = (m, code = 2) => { console.error(m); process.exit(code); };
const C = loadConfig();
const REF = semTarget(C, 'referentials'), HOST = REF.url;
// the consumer data products (copy-codes, resubmit, explain, clients): tenant.url, else the referentials' tenant
const T0 = semTarget(C, 'tenant'), TEN = T0.url ? T0 : REF;
const DL = opt('data-location', getKey(C, 'referenceData.dataLocation') || '');
if (!HOST || !DL) fail('referentials.url (or tenant.url) and referenceData.dataLocation are needed: node <plugin>/tools/toolkit-config.mjs set <key> <value>');
const JOB = 'CONTRIBUTION_INTAKE', PUBLISHER = 'DQAUDIT';
const tokens = {};
// semToken: stops before any call when the sem profile of the target is signed in to another tenant.
// dl: ReferenceData's data location goes to the referentials target, any other to the consumer's tenant.
const which = (dl) => (dl === DL ? 'referentials' : TEN.which);
const hostOf = (dl) => (dl === DL ? HOST : TEN.url);
const auth = (dl = DL) => { const w = which(dl); try { return (tokens[w] ??= semToken(w)); } catch (e) { return fail(e.message, 1); } };
async function query(entity, filter = '', fields = '', soft = false, dl = DL, view = 'GD') {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const q = new URLSearchParams({ $limit: '1000', $offset: String(offset) }); if (filter) q.set('$f', filter); if (fields) q.set('$fields', fields);
    const r = await fetch(`${hostOf(dl)}/dm/api/rest/query/${dl}/${entity}/${view}?${q}`, { headers: { Authorization: `Bearer ${auth(dl)}` } });
    if (!r.ok && soft) return null;
    if (!r.ok) fail(`${dl}/${entity}/${view}: ${httpErrorLine(r.status, await r.text().catch(() => ''))}`, 1);
    const recs = (await r.json()).records || []; out.push(...recs);
    if (recs.length < 1000) return out;
  }
}
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const key = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const sysOf = (m) => m.FID_SourceSystem ?? m.SourceSystem?.Code ?? m.SourceSystem;
async function load(entity, records, what, { dl = DL, job = JOB, publisher = PUBLISHER, show = true } = {}) {
  if (!has('yes')) { console.log(`[dry run] would load ${records.length} ${entity} into ${dl} (job ${job}, publisher ${publisher}); add --yes once the user agrees`); if (show) console.log(JSON.stringify(records.slice(0, 20), null, 2)); return; }
  const body = { action: 'CREATE_LOAD_AND_SUBMIT', programName: 'sdp-reference-data', loadDescription: what, jobName: job,
    persistOptions: { defaultPublisherId: publisher, missingIdBehavior: 'GENERATE', persistMode: 'ALWAYS', optionsPerEntity: { [entity]: { enrichers: [], validations: [] } } }, persistRecords: { [entity]: records } };
  const post = () => fetch(`${hostOf(dl)}/dm/api/rest/loads/${dl}`, { method: 'POST', headers: { Authorization: `Bearer ${auth(dl)}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let r = await post();
  // a role assigned a moment ago reaches the REST API after about 2 minutes: retry a 403 a few times
  for (let i = 0; r.status === 403 && i < 4; i++) { console.error(`403 on ${dl}: retrying in 30 s (a new role assignment takes about 2 minutes to apply)`); await new Promise((ok) => setTimeout(ok, 30000)); r = await post(); }
  const txt = await r.text().catch(() => ''); let j = {}; try { j = JSON.parse(txt); } catch { /* an HTML error page */ }
  const msg = (x) => (typeof x === 'string' ? x : x?.errorMessage ?? x?.message ?? (x ? JSON.stringify(x) : null));
  const role = dl === DL ? 'the ReferenceDataContributor role (or a ReferenceData steward role)' : `a role of ${dl} that may create ${entity} records (its integration or loader role)`;
  if (!r.ok) fail(`load into ${dl} refused: ${msg(j.error) || msg(j.message) || msg(j) || httpErrorLine(r.status, txt)}${r.status === 403 ? ` (needs ${role})` : ''}`, 1);
  const review = dl !== DL ? `certified by ${job} in ${dl}` : `reviewed in ${entity === 'SourceCodeMapping' ? 'Mapping review' : entity === 'ReferenceDataRequest' ? 'Contribution review' : `${entity} change`}`;
  console.log(`sent: ${records.length} ${entity} to ${dl} (load ${j.loadId ?? j.load?.loadId ?? '?'}, ${j.status || 'submitted'}), ${review}`);
}

// the integration job of a consumer data location: --job, else INTEGRATE_ALL when it exists, else
// its only INTEGRATE_* job (INTEGRATE_SUPPLIERS...); several or none: say which, never guess
function consumerJob(dl) {
  if (opt('job')) return opt('job');
  let jobs = []; try { jobs = JSON.parse(execSync(`sem dm data-locations jobs --data-location-name ${dl} --json${semFlags(TEN)}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).map((j) => j.name); } catch { return 'INTEGRATE_ALL'; }
  if (jobs.includes('INTEGRATE_ALL')) return 'INTEGRATE_ALL';
  const integ = jobs.filter((n) => /^INTEGRATE/i.test(n));
  if (integ.length === 1) return integ[0];
  fail(`${dl} has no INTEGRATE_ALL job; give --job (${(integ.length ? integ : jobs.filter((n) => !/^DAJ_/.test(n))).join(', ') || 'no job found'})`);
}
const [cmd, ...rest] = pos;
if (cmd === 'status') {
  const req = await query('ReferenceDataRequest', "Status IN ('SUBMITTED', 'IN_REVIEW')", 'RequestKey');
  const map = await query('SourceCodeMapping', "Status = 'PROPOSED'", 'ID');
  console.log(`${DL}: ${req.length} contribution request(s) waiting, ${map.length} proposed mapping(s) waiting`);
} else if (cmd === 'codes') {
  const [entity] = rest; if (!entity) fail('codes <Entity>');
  const fl = opt('fields', '');
  // --view GD (default) | MD | SD | SE | GE: SE shows the source errors (why a contribution did not land)
  let recs = await query(entity, opt('filter', ''), fl, false, DL, opt('view', 'GD'));
  if (fl) { const fs_ = fl.split(','); recs = recs.map((r) => Object.fromEntries(fs_.map((f) => [f, r[f]]))); }
  console.log(JSON.stringify(recs, null, 2)); console.error(`${recs.length} ${entity}`);
} else if (cmd === 'resolve') {
  const [entity, ...values] = rest; if (!entity || !values.length) fail('resolve <Entity> <value>...');
  const CA = opt('code-attribute', 'Code'), matchOn = (opt('match-on', '') || '').split(',').filter(Boolean);
  const refs = await query(entity);
  const codes = new Map(refs.map((r) => [String(r[CA]), r]));
  const byKey = new Map(); for (const r of refs) for (const a of [CA, ...matchOn]) if (r[a] != null && !byKey.has(key(r[a]))) byKey.set(key(r[a]), String(r[CA]));
  const tr = opt('translations', `${entity}Translation`), via = new Map();
  if (tr !== 'none') for (const t of (await query(tr, '', '', true)) || []) {
    const c = t[`FID_${entity}`] ?? t[entity]?.[CA] ?? t[entity];
    if (c != null && t.Label != null && !byKey.has(key(t.Label))) { byKey.set(key(t.Label), String(c)); via.set(key(t.Label), `${tr} ${t.FID_Language ?? t.Language?.Code ?? ''}`.trim()); }
  }
  // The code set defaults to the entity and is compared without case or separators (Country = COUNTRY,
  // UnitOfMeasure = UNIT_OF_MEASURE): a missing or mis-cased --code-set must not hide the mappings.
  const sys = opt('source-system'), norm = (s) => String(s ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
  const cs = norm(opt('code-set', entity));
  const maps = new Map(); for (const m of await query('SourceCodeMapping')) if (norm(m.CodeSet) === cs) maps.set(`${sysOf(m)}|${m.SourceCode}`, m);
  if (!maps.size) console.error(`no source code mapping found for code set ${opt('code-set', entity)}: check --code-set`);
  const out = values.map((v) => {
    if (codes.has(v)) return { value: v, result: 'code', code: v };
    const m = sys ? maps.get(`${sys}|${v}`) : [...maps.values()].find((x) => x.SourceCode === v);
    // REJECTED: refused by the data owner (Mapping review); never propose it again, fix the source value
    if (m) return { value: v, result: `mapping ${m.Status}`, code: m.Status === 'REJECTED' ? null : m.StandardCode, sourceSystem: sysOf(m), ...(m.Status === 'REJECTED' ? { note: 'rejected by the data owner: correct the value in the source system; do not propose it again' } : {}) };
    const s = byKey.get(key(v));
    return s ? { value: v, result: 'suggestion', code: s, ...(via.has(key(v)) ? { via: via.get(key(v)) } : {}) } : { value: v, result: 'unresolved', code: null };
  });
  console.log(JSON.stringify(out, null, 2));
} else if (cmd === 'propose-mapping') {
  const r = { FID_SourceSystem: opt('source-system'), CodeSet: opt('code-set'), SourceCode: opt('source-code'), StandardCode: opt('standard-code') };
  for (const [k, v] of Object.entries(r)) if (!v) fail(`--${k.replace('FID_', '').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()} is required`);
  const existing = (await query('SourceCodeMapping', `CodeSet = ${q(r.CodeSet)} AND SourceCode = ${q(r.SourceCode)}`)).filter((m) => sysOf(m) === r.FID_SourceSystem);
  if (existing.length) { console.log(`already there: ${r.FID_SourceSystem} ${r.CodeSet} ${r.SourceCode} -> ${existing[0].StandardCode} (${existing[0].Status})${existing[0].Status === 'REJECTED' ? ': rejected by the data owner, correct the source value instead' : ''}; nothing sent`); process.exit(0); }
  await load('SourceCodeMapping', [{ ...r, Status: 'PROPOSED', ProposedBy: opt('by', 'sdp-reference-data'), Evidence: opt('evidence') }], `Proposed mapping ${r.FID_SourceSystem} ${r.CodeSet} ${r.SourceCode}`);
} else if (cmd === 'propose-code') {
  const entity = opt('entity'), code = opt('code'), name = opt('name');
  if (!entity || !code || !name) fail('propose-code --entity <CodeSetEntity> --code <code> --name <name> [--text "..."] [--yes]');
  const ex = await query(entity, `Code = ${q(code)}`, 'Code,Name,Status');
  if (ex.length) { console.log(`already there: ${entity} ${code} ${ex[0].Name} (${ex[0].Status}); nothing sent - propose a mapping or a CODE_CHANGE request instead`); process.exit(0); }
  await load(entity, [{ Code: code, Name: name, Status: 'PROPOSED', Description: [opt('text'), `Proposed by ${opt('by', 'sdp-reference-data')}.`].filter(Boolean).join(' ').slice(0, 2000) }], `Proposed ${entity} ${code}`);
} else if (cmd === 'request') {
  const kind = opt('kind'), subject = opt('subject'), dp = opt('requesting-data-product');
  if (!kind || !subject || !dp) fail('--kind, --subject and --requesting-data-product are required');
  const k = ['REQ', dp, kind, subject, opt('proposed-code') || opt('source-value') || opt('proposed-label') || ''].map((p) => String(p).replace(/[^\w.-]+/g, '_')).join(':').slice(0, 400);
  if ((await query('ReferenceDataRequest', `RequestKey = ${q(k)}`, 'RequestKey')).length) { console.log(`already requested: ${k}; nothing sent`); process.exit(0); }
  await load('ReferenceDataRequest', [{ RequestKey: k, Kind: kind, Subject: subject, RequestingDataProduct: dp, ProposedCode: opt('proposed-code'), ProposedLabel: opt('proposed-label'),
    SourceSystemCode: opt('source-system'), SourceValue: opt('source-value'), ProposedText: opt('text'), Evidence: opt('evidence'), RequestedBy: opt('by', 'sdp-reference-data'), Status: 'SUBMITTED' }], `Reference data request ${k}`);
} else if (cmd === 'copy-codes') {
  const ents = argv.flatMap((a, i) => (a === '--entity' && argv[i + 1] ? [argv[i + 1]] : [])), to = opt('to');
  if (!ents.length || !to) fail('copy-codes --entity <CodeSetEntity> [--entity ...] --to <consumer data location> [--yes]');
  const fields = opt('fields', 'Code,Name');
  for (const e of ents) {
    const recs = (await query(e, "Status = 'ACTIVE'", fields)).map((r) => Object.fromEntries(fields.split(',').map((f) => [f, r[f]])));
    await load(e, recs, `Copy of the ACTIVE ${e} codes of ${DL} (codes only, no mappings)`, { dl: to, job: consumerJob(to), publisher: opt('publisher', 'REFDATA'), show: false });
  }
} else if (cmd === 'resubmit') {
  const to = opt('to'), entity = opt('entity');
  if (!to || !entity) fail('resubmit --to <consumer data location> --entity <Entity> [--job INTEGRATE_ALL] [--yes]');
  // a test run: a code approved after the copy (XK) was still missing from the consumer's code table, so
  // the resent records were rejected again. The copies named by --copies (default: those the
  // consumer holds among Country, Currency, Language) must hold every ACTIVE code first.
  const copies = (opt('copies') || 'Country,Currency,Language').split(',').filter(Boolean);
  const stale = [];
  for (const c of copies) {
    const got = await query(c, '', 'Code', true, to, 'GD'); if (!got) continue; // not a copy of this consumer
    const local = new Set(got.map((r) => r.Code));
    const miss = ((await query(c, "Status = 'ACTIVE'", 'Code', true)) || []).map((r) => r.Code).filter((x) => !local.has(x));
    if (miss.length) stale.push(`${c}: ${miss.length} ACTIVE code(s) missing (${miss.slice(0, 8).join(', ')}) -> refdata.mjs copy-codes --entity ${c} --to ${to}`);
  }
  if (stale.length && !argv.includes('--skip-copy-check')) fail(`the code copies of ${to} are older than ReferenceData; refresh them first, or the records are rejected again:\n  ${stale.join('\n  ')}\n(--skip-copy-check sends anyway)`);
  const LOOKUP_ERR = /(CodeSetMissing|ValueMissing|MappingMissing)/;
  const errs = (await query(entity, '', '', false, to, 'SE')).filter((r) => LOOKUP_ERR.test(JSON.stringify(r)));
  const keys = new Map(); for (const r of errs) if (r.PublisherID && r.SourceID) keys.set(`${r.PublisherID}|${r.SourceID}`, r);
  if (!keys.size) { console.log(`${to}/${entity}: no record rejected by a lookup validation`); process.exit(0); }
  const byPub = new Map(); for (const k of keys.keys()) { const [p, id] = k.split('|'); if (!byPub.has(p)) byPub.set(p, []); byPub.get(p).push(id); }
  const TECH = /^(LoadID|PublisherID|ClassName|B_|Created|Updated|Credate|Upddate|Creator|Updator|ErrorStatus|FID_Ref)|(Mapped|Suggestion|LookupStatus)$/;
  for (const [pub, ids] of byPub) {
    const latest = new Map();
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100);
      for (const r of await query(entity, `PublisherID = ${q(pub)} AND SourceID IN (${part.map(q).join(', ')})`, '', false, to, 'SD'))
        if (!latest.has(r.SourceID) || (r.LoadID ?? 0) > (latest.get(r.SourceID).LoadID ?? 0)) latest.set(r.SourceID, r);
    }
    const recs = [...latest.values()].map((r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => !TECH.test(k) && v !== null && typeof v !== 'object')));
    console.log(`${pub}: ${recs.length} rejected record(s) to send again (${[...latest.keys()].slice(0, 10).join(', ')}${latest.size > 10 ? ', ...' : ''})`);
    await load(entity, recs, `Rejected ${entity} records of ${pub} sent again after a ReferenceData decision`, { dl: to, job: consumerJob(to), publisher: pub, show: false });
  }
} else if (cmd === 'explain') {
  // a test run: "why is this record rejected / unresolved?" took several REST reads by hand. One command:
  // the source value of each lookup (Src<A>), what the record got (FID_Ref<A>, <A>Suggestion), the
  // lookup errors, and what ReferenceData holds for that value (mapping and its status).
  const to = opt('to'), entity = opt('entity'), id = rest[0], pub = opt('publisher');
  if (!to || !entity || !id) fail('explain --to <consumer data location> --entity <Entity> <source id> [--publisher <publisher>]');
  const f = `SourceID = ${q(id)}${pub ? ` AND PublisherID = ${q(pub)}` : ''}`;
  const sd = (await query(entity, f, '', true, to, 'SD')) || [];
  if (!sd.length) fail(`${to}/${entity}: no source record ${id}${pub ? ` from ${pub}` : ''}`, 1);
  const latest = new Map(); for (const r of sd) if (!latest.has(r.PublisherID) || (r.LoadID ?? 0) > (latest.get(r.PublisherID).LoadID ?? 0)) latest.set(r.PublisherID, r);
  const mi = (await query(entity, f, '', true, to, 'MI')) || [];
  const se = ((await query(entity, f, '', true, to, 'SE')) || []);
  const maps = (await query('SourceCodeMapping', '', '', true)) || [];
  for (const [p, r] of latest) {
    const m = mi.find((x) => x.PublisherID === p);
    // SE rows carry no LoadID on this platform: keep them all (rehearsal 18 Dec (2) lost every error)
    const errs = se.filter((x) => x.PublisherID === p && (x.LoadID == null || x.LoadID >= (r.LoadID ?? 0)));
    const names = [...new Set(errs.map((x) => x.ConstraintName).filter(Boolean))];
    console.log(`${entity} ${id} from ${p} (load ${r.LoadID ?? '?'}): ${m ? 'in master records' : 'not in master records'}${names.length ? `, rejected by ${names.join(', ')}` : errs.length ? `, ${errs.length} error record(s)` : ''}`);
    // only the looked-up attributes (Ref<A> or <A>Suggestion next to Src<A>): rehearsal 18 Dec listed
    // every Src attribute (name, VAT, e-mail) as "no mapping: propose-mapping"
    const rec = { ...r, ...(m || {}) };
    const lookups = Object.keys(r).map((k) => /^Src(\w+)$/.exec(k)?.[1]).filter(Boolean).filter((A) => [`FID_Ref${A}`, `Ref${A}`, `${A}Suggestion`].some((k) => k in rec));
    if (!lookups.length) console.log('  no looked-up attribute (Src<A> with Ref<A>) on this entity');
    for (const A of lookups) {
      // a rejected record still holds its enriched values in its error rows
      const got = m || errs[0];
      const v = r[`Src${A}`], code = got?.[`FID_Ref${A}`] ?? got?.[`Ref${A}`] ?? null, sug = got?.[`${A}Suggestion`] ?? null;
      const mp = v == null ? [] : maps.filter((x) => key(x.SourceCode) === key(v));
      const ref = mp.length ? mp.map((x) => `${sysOf(x)}/${x.CodeSet}: ${x.SourceCode} -> ${x.StandardCode} ${x.Status}`).join('; ') : 'no mapping for this value';
      // rehearsal 18 Dec (2): a record rejected by another validation (e-mail, IBAN) has no lookup
      // result, and an ACTIVE mapping fell through to "no mapping": both gave wrong advice
      const active = mp.some((x) => x.Status === 'ACTIVE');
      const why = code ? (m ? 'resolved' : 'resolved, but the record is rejected by the errors above') : !m ? `not looked up: the record is not in master records${active ? ' (an ACTIVE mapping exists)' : ''}; fix the errors above first` : v == null || v === '' ? 'empty source value' : active ? 'an ACTIVE mapping exists: resend the record (resubmit) after copy-codes' : mp.some((x) => x.Status === 'APPROVED') ? 'a mapping is APPROVED: resend the record (resubmit) after copy-codes' : mp.some((x) => x.Status === 'PROPOSED') ? 'the mapping waits for review in Mapping review' : mp.some((x) => x.Status === 'REJECTED') ? 'the mapping was REJECTED: correct the value at the source' : sug ? `no mapping; suggested code ${sug}: propose-mapping` : 'no mapping, no suggestion: propose-mapping or request a code';
      console.log(`  ${A}: source "${v ?? ''}" -> ${code ?? '(none)'}${sug ? `, suggestion ${sug}` : ''} | ReferenceData: ${ref} | ${why}`);
    }
  }
} else if (cmd === 'clients') {
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path');
  const key = (process.env.REFDATA_LOOKUP_KEY || (opt('key-file') ? readFileSync(opt('key-file'), 'utf8') : '')).trim();
  const base = `${HOST}/dm/api/rest/named-query/${DL}`;
  const inp = (n, l) => ({ name: n, label: l, dataType: 'STRING', description: null });
  const out = (n, l, sel) => ({ name: n, label: l, dataType: 'STRING', valueSelector: sel, defaultValue: null, onAbsentValueBehavior: 'USE_DEFAULT_VALUE', onDataTypeMismatchBehavior: 'USE_DEFAULT_VALUE', description: null });
  const common = { httpMethod: 'GET', requestBody: '', requestBodyFormat: 'NONE', requestHeaders: `Accept: application/json\nAPI-Key: ${key || '<API_KEY>'}`, successStatusCodes: '2xx', timeout: 5000, maxRetries: 1, errorSelector: null };
  const clients = [{ ...common, name: 'RefDataResolveMapping', label: 'ReferenceData - resolve mapping', description: `Standard code of one source value through an ACTIVE mapping of ${DL} (named query ResolveSourceCode). Empty when no mapping.`,
    requestInputs: [inp('source', 'Source system'), inp('codeSet', 'Code set'), inp('value', 'Source value')], requestUrl: `${base}/ResolveSourceCode/GD?source=\${source}&codeSet=\${codeSet}&value=\${value}`,
    responseOutputs: [out('StandardCode', 'Standard code', '$.records[0].StandardCode')] }];
  for (const e of opt('code-sets', 'Country,Currency').split(',').filter(Boolean))
    clients.push({ ...common, name: `RefDataSuggest${e}`, label: `ReferenceData - suggest ${e.toLowerCase()}`, description: `ACTIVE ${e.toLowerCase()} of ${DL} whose code or name matches a value (named query Suggest${e}); ExactCode when the value is the code itself.`,
      requestInputs: [inp('value', 'Source value')], requestUrl: `${base}/Suggest${e}/GD?value=\${value}`,
      responseOutputs: [out('Code', 'Suggested code', '$.records[0].Code'), out('Name', 'Suggested name', '$.records[0].Name'), out('ExactCode', 'Exact code', '$.records[0].ExactCode')] });
  if (!has('yes') || !key) {
    console.log(`[dry run] would create or update ${clients.map((c) => c.name).join(', ')} on ${TEN.url}${key ? '' : ' (no key: set $REFDATA_LOOKUP_KEY or --key-file, an API key of the role ReferenceDataReader)'}; add --yes once the user agrees`);
    for (const c of clients) console.log(`  ${c.name}: GET ${c.requestUrl}`);
  } else {
    const dir = mkdtempSync(join(tmpdir(), 'refdata-'));
    try {
      for (const c of clients) { const f = join(dir, `${c.name}.json`); writeFileSync(f, JSON.stringify(c)); execSync(`sem dm admin rest-clients set ${c.name} -i "${f}"${semFlags(TEN)}`, { stdio: ['ignore', 'ignore', 'inherit'] }); console.log(`set: ${c.name}`); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
} else {
  fail('usage: status | codes <Entity> | resolve <Entity> <value>... | propose-mapping ... | propose-code ... | request ... | copy-codes ... | resubmit ... | explain ... | clients ... (see the header of this file)');
}
