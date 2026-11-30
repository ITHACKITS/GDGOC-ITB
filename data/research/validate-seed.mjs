#!/usr/bin/env node
/**
 * Zero-dependency ESM validator for data/research/schemes.json
 * Validates strictly against overseas_enterprise_spec.md §0.3–§0.6, §0.12–§0.14 (D-1..D-14, G-CYC-1..7)
 * plus end-to-end simulation checks for C-1, C-2, C-3, M-2, and M-3.
 *
 * Flags:
 *   --allow-verified   Permit human-verified rules (still enforces full D-3 validation).
 *                      Default (seed mode) requires 0 human-verified rules/cycles.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = resolve(__dirname, 'schemes.json');
const ALLOW_VERIFIED = process.argv.includes('--allow-verified');

const AREAS = new Set([
  'eligibility',
  'academic_standing',
  'tests',
  'experience',
  'documents',
  'commitments',
  'selection_stages',
]);
const STATUSES = new Set(['met', 'partly', 'not_met', 'unknown', 'not_applicable']);
const SEVERITIES = new Set(['blocker', 'required', 'advisory']);
const CONFIDENCES = new Set(['high', 'medium', 'low', 'unverified']);
const RULE_CONFIDENCES = new Set(['high', 'medium']);
const CYCLE_STATUSES = new Set(['open', 'closed', 'expected', 'unconfirmed']);
const SOURCE_TYPES = new Set(['official', 'partner', 'media']);
const READ_METHODS = new Set(['raw', 'rendered', 'summary', 'snippet', 'mirror']);
const HIGH_CONF_READ_METHODS = new Set(['raw', 'rendered']);
const READ_BY = new Set(['ai-agent', 'person']);
const CHECK_METHODS = new Set(['fetch', 'browser', 'manual']);
const SCHEME_LEVELS = new Set(['master', 'doctoral', 'master_doctoral', 'bachelor', 'non_degree', 'all']);
const TIERS = new Set(['A', 'B', 'C']);
const PALETTES = ['sage', 'rose', 'navy', 'mustard', 'teal', 'plum'];
const MOTIFS = ['mountain', 'sea', 'plain', 'skyline', 'forest', 'desert', 'island', 'river', 'campus', 'coast'];
const TIMEZONES = new Set(['Asia/Jakarta', 'UTC', 'Europe/London']);
const RULE_TYPES = new Set([
  'number_min',
  'enum_in',
  'must_not',
  'age_max_on_date',
  'born_on_or_after',
  'date_valid_on',
  'test_requirement',
  'waiver_if',
  'document_required',
  'commitment',
  'manual_check',
  'years_since',
  'hours_calculator',
]);
const WORK_TYPES = new Set(['full_time', 'part_time', 'voluntary', 'internship']);
const VALID_APPLIES_WHEN_FIELDS = new Set([
  'plan.criterion',
  'plan.level',
  'plan.studyLocation',
  'plan.track',
  'flags.hasUnconditionalLoA',
  'citizenship',
  'residenceCountry',
  'degree.level',
]);

// Strict §0.12 allowed key sets
const TOP_KEYS = new Set(['dataVersion', 'asOf', 'researchedBy', 'notes', 'providers', 'sources', 'schemes', 'cycles', 'rules']);
const PROVIDER_KEYS = new Set(['id', 'name', 'country', 'officialDomains', 'contact', 'scamWarningNote']);
const SOURCE_KEYS = new Set(['id', 'url', 'publisher', 'type', 'readMethod', 'readAt', 'readBy', 'checkMethod', 'contentHash', 'lastCheckedAt', 'tosNote']);
const SCHEME_KEYS = new Set(['id', 'providerId', 'name', 'shortName', 'level', 'destinations', 'tier', 'ships', 'criteria', 'currentCycleId', 'referenceCycleId', 'stamp', 'listingNotes', 'notEncoded', 'officialUrl', 'scamNote']);
const NOT_ENCODED_KEYS = new Set(['area', 'criteria', 'note']);
const STAMP_KEYS = new Set(['countryText', 'frameStyle', 'palette', 'motif', 'seed']);
const CYCLE_KEYS = new Set(['id', 'schemeId', 'label', 'statusOverride', 'openAt', 'closeAt', 'closeEndOfMinute', 'displayTimezone', 'referenceDates', 'stages', 'note', 'sourceIds', 'confidence', 'verifiedAt']);
const STAGE_KEYS = new Set(['id', 'label', 'start', 'end', 'resultsOn']);
const REF_DATE_KEYS = new Set(['ageOn', 'testValidAnchor', 'degreeCutoffDate']);
const RULE_KEYS = new Set(['id', 'schemeId', 'area', 'severity', 'statement', 'params', 'appliesWhen', 'gapAction', 'overseasEstimate', 'sourceId', 'sourceQuote', 'confidence', 'verifiedAt', 'verifiedBy', 'version']);
const GAP_ACTION_KEYS = new Set(['id', 'label', 'leadTimeDays', 'dependsOn', 'changesVerdictTo']);
const APPLIES_WHEN_KEYS = new Set(['field', 'equals', 'in', 'notIn']);
const RULE_PARAMS_KEYS = {
  number_min: new Set(['type', 'field', 'scale', 'lookupBy', 'table']),
  enum_in: new Set(['type', 'field', 'allowed', 'lookupBy', 'allowedByContext']),
  must_not: new Set(['type', 'flag', 'question']),
  age_max_on_date: new Set(['type', 'refDateFrom', 'lookupBy', 'table']),
  born_on_or_after: new Set(['type', 'date']),
  date_valid_on: new Set(['type', 'of', 'anchorFrom', 'floor', 'windowYears', 'inclusive']),
  test_requirement: new Set(['type', 'accepted', 'contextBy', 'minComponent']),
  waiver_if: new Set(['type', 'when', 'waives']),
  document_required: new Set(['type', 'items', 'minCount']),
  commitment: new Set(['type', 'key', 'minYears', 'noBond']),
  manual_check: new Set(['type', 'prompt']),
  years_since: new Set(['type', 'field', 'minYears', 'maxYears', 'anchorFrom']),
  hours_calculator: new Set(['type', 'minHours', 'minSpanMonths', 'maxPeriods', 'includeWindow', 'includeTypes']),
};

const EXPECTED_RULE_COUNTS = {
  'lpdp-share': 12,
  'lpdp-stem': 12,
  chevening: 10,
  'fulbright-masters': 10,
  'australia-awards': 7,
  'mext-research': 10,
  'daad-epos': 4,
  'lpdp-australia-awards': 3,
};

const FORBIDDEN_WORD_RE = /eligible|qualify|guarantee|chance|%/i;
const OPEN_QUOTE_RE = /applications\s+are\s+(?:now\s+)?(?:open|accepted)|open\s+(?:as\s+of|on)|accept(?:s|ed|ing)\s+applications/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_OFFSET_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const errors = [];
function fail(msg) {
  errors.push(msg);
}

function checkAllowedKeys(obj, allowed, context) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    fail(`${context}: expected plain object`);
    return;
  }
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      fail(`D-1 ${context}: unknown/non-§0.12 key "${key}"`);
    }
  }
}

function isValidIsoDate(val) {
  if (typeof val !== 'string' || !ISO_DATE_RE.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidIsoDateTime(val) {
  if (typeof val !== 'string' || !ISO_DATETIME_OFFSET_RE.test(val)) return false;
  return !Number.isNaN(Date.parse(val));
}

function parseHttpUrl(val) {
  if (typeof val !== 'string') return null;
  try {
    const u = new URL(val);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null;
  } catch {
    return null;
  }
}

function hostMatchesDomains(hostname, domains) {
  const h = hostname.toLowerCase();
  return domains.some((d) => {
    const dom = d.toLowerCase();
    return h === dom || h.endsWith(`.${dom}`);
  });
}

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function deriveStamp(id) {
  const seed = fnv1a32(id);
  return {
    seed,
    frameStyle: (seed % 4) + 1,
    palette: PALETTES[(seed >>> 2) % PALETTES.length],
    motif: MOTIFS[(seed >>> 5) % MOTIFS.length],
  };
}

const CLOSE_ONLY_OPEN_WINDOW_DAYS = 120;

function cycleStatus(cycle, nowIso) {
  const now = Date.parse(nowIso);
  const closeMs = cycle.closeAt
    ? Date.parse(cycle.closeAt) + (cycle.closeEndOfMinute ? 60_000 : 0)
    : null;
  const openMs = cycle.openAt ? Date.parse(cycle.openAt) : null;

  if (closeMs !== null && now >= closeMs) return 'closed';
  // Same rule as backend/src/engine/dates.ts (W10): a close date alone counts as open only within
  // CLOSE_ONLY_OPEN_WINDOW_DAYS of the close; an explicit unconfirmed/expected override always wins.
  if (
    closeMs !== null &&
    (openMs === null || openMs <= now) &&
    cycle.statusOverride !== 'unconfirmed' &&
    cycle.statusOverride !== 'expected' &&
    (openMs !== null ||
      cycle.statusOverride === 'open' ||
      closeMs - now <= CLOSE_ONLY_OPEN_WINDOW_DAYS * 86_400_000)
  ) {
    return 'open';
  }
  if (openMs !== null && now < openMs) return 'expected';
  return cycle.statusOverride ?? 'unconfirmed';
}

function isRuleHumanVerified(rule) {
  return (
    rule.confidence === 'high' &&
    typeof rule.verifiedAt === 'string' &&
    Array.isArray(rule.verifiedBy) &&
    rule.verifiedBy.length > 0
  );
}

function effectiveSeverity(rule) {
  if (isRuleHumanVerified(rule)) return rule.severity;
  return rule.severity === 'blocker' ? 'required' : rule.severity;
}

function canReturnNotMetOrPartly(rule) {
  const t = rule.params?.type;
  if (t === 'manual_check' || t === 'waiver_if') return false;
  if (t === 'commitment' && rule.params.noBond === true) return false;
  return true;
}

// --- Load JSON ---
let data;
try {
  data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
} catch (err) {
  console.error(`FATAL: Could not read or parse ${DATA_PATH}: ${err.message}`);
  process.exit(1);
}

// --- Top-level checks ---
checkAllowedKeys(data, TOP_KEYS, 'top-level');
if (typeof data.dataVersion !== 'string' || !data.dataVersion.trim()) {
  fail('Top-level dataVersion must be a non-empty string');
}
if (!isValidIsoDate(data.asOf)) {
  fail(`Top-level asOf must be a valid IsoDate, got: ${data.asOf}`);
}
for (const key of ['providers', 'sources', 'schemes', 'cycles', 'rules']) {
  if (!Array.isArray(data[key])) {
    fail(`Top-level "${key}" must be an array`);
  }
}
if (errors.length > 0) {
  console.error('Validation failed (structural):');
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}

// Global ID uniqueness across collections (D-1)
const globalIds = new Map();
function registerId(id, kind) {
  if (typeof id !== 'string' || !id.trim()) {
    fail(`${kind}: missing or empty id`);
    return;
  }
  if (globalIds.has(id)) {
    fail(`D-1 Duplicate id "${id}" in ${kind} (already used in ${globalIds.get(id)})`);
  } else {
    globalIds.set(id, kind);
  }
}

// --- 1. Providers ---
const providersById = new Map();
for (const p of data.providers) {
  checkAllowedKeys(p, PROVIDER_KEYS, `Provider(${p?.id})`);
  registerId(p.id, 'providers');
  providersById.set(p.id, p);
  if (typeof p.name !== 'string' || !p.name.trim()) fail(`Provider ${p.id}: missing name`);
  if (typeof p.country !== 'string' || !p.country.trim()) fail(`Provider ${p.id}: missing country`);
  if (!Array.isArray(p.officialDomains) || p.officialDomains.length === 0) {
    fail(`Provider ${p.id}: officialDomains must be a non-empty array`);
  }
}

// --- 2. Sources ---
const sourcesById = new Map();
for (const s of data.sources) {
  checkAllowedKeys(s, SOURCE_KEYS, `Source(${s?.id})`);
  registerId(s.id, 'sources');
  sourcesById.set(s.id, s);
  if (!parseHttpUrl(s.url)) fail(`Source ${s.id}: invalid HTTP/HTTPS url "${s.url}"`);
  if (typeof s.publisher !== 'string' || !s.publisher.trim()) fail(`Source ${s.id}: missing publisher`);
  if (!SOURCE_TYPES.has(s.type)) fail(`Source ${s.id}: invalid type "${s.type}"`);
  if (!READ_METHODS.has(s.readMethod)) fail(`Source ${s.id}: invalid readMethod "${s.readMethod}"`);
  if (s.readMethod === 'mirror' && s.type === 'official') {
    fail(`Source ${s.id}: readMethod='mirror' must not be tagged type='official' (M-6)`);
  }
  if (!isValidIsoDate(s.readAt)) fail(`Source ${s.id}: invalid readAt "${s.readAt}"`);
  if (!READ_BY.has(s.readBy)) fail(`Source ${s.id}: invalid readBy "${s.readBy}"`);
  if (!CHECK_METHODS.has(s.checkMethod)) fail(`Source ${s.id}: invalid checkMethod "${s.checkMethod}"`);
  if (s.lastCheckedAt !== undefined && !isValidIsoDateTime(s.lastCheckedAt)) {
    fail(`Source ${s.id}: invalid lastCheckedAt "${s.lastCheckedAt}"`);
  }
}

// --- 3. Schemes (pre-index) ---
const schemesById = new Map();
for (const sc of data.schemes) {
  checkAllowedKeys(sc, SCHEME_KEYS, `Scheme(${sc?.id})`);
  registerId(sc.id, 'schemes');
  schemesById.set(sc.id, sc);
}

// --- 4. Cycles ---
const cyclesById = new Map();
for (const c of data.cycles) {
  checkAllowedKeys(c, CYCLE_KEYS, `Cycle(${c?.id})`);
  registerId(c.id, 'cycles');
  cyclesById.set(c.id, c);
  if (!schemesById.has(c.schemeId)) {
    fail(`Cycle ${c.id}: schemeId "${c.schemeId}" not found in schemes`);
  }
  if (typeof c.label !== 'string' || !c.label.trim()) fail(`Cycle ${c.id}: missing label`);
  if (c.statusOverride !== undefined && !CYCLE_STATUSES.has(c.statusOverride)) {
    fail(`Cycle ${c.id}: invalid statusOverride "${c.statusOverride}"`);
  }
  if (c.openAt !== undefined && !isValidIsoDateTime(c.openAt)) {
    fail(`Cycle ${c.id}: openAt must be IsoDateTime with offset, got "${c.openAt}"`);
  }
  if (c.closeAt !== undefined && !isValidIsoDateTime(c.closeAt)) {
    fail(`Cycle ${c.id}: closeAt must be IsoDateTime with offset, got "${c.closeAt}"`);
  }
  if (c.openAt && c.closeAt && Date.parse(c.openAt) > Date.parse(c.closeAt)) {
    fail(`Cycle ${c.id}: openAt (${c.openAt}) is after closeAt (${c.closeAt})`);
  }
  if (c.closeEndOfMinute !== undefined) {
    if (typeof c.closeEndOfMinute !== 'boolean') {
      fail(`Cycle ${c.id}: closeEndOfMinute must be boolean`);
    } else if (c.closeEndOfMinute && (!c.closeAt || !/T23:59:00/.test(c.closeAt))) {
      fail(`Cycle ${c.id}: closeEndOfMinute=true only valid for 23:59 closeAt (§0.12), got "${c.closeAt}"`);
    }
  }
  if (c.closeAt && /T23:59:00/.test(c.closeAt) && c.closeEndOfMinute !== true) {
    fail(`Cycle ${c.id}: closeAt at 23:59 (${c.closeAt}) must set closeEndOfMinute=true (§0.13 item 10)`);
  }
  if (!TIMEZONES.has(c.displayTimezone)) {
    fail(`Cycle ${c.id}: invalid displayTimezone "${c.displayTimezone}"`);
  }
  checkAllowedKeys(c.referenceDates, REF_DATE_KEYS, `Cycle(${c.id}).referenceDates`);
  if (c.referenceDates && typeof c.referenceDates === 'object') {
    for (const [k, v] of Object.entries(c.referenceDates)) {
      if (!isValidIsoDate(v)) fail(`Cycle ${c.id}: referenceDates.${k} invalid IsoDate "${v}"`);
    }
  }
  if (!Array.isArray(c.stages)) {
    fail(`Cycle ${c.id}: stages must be an array`);
  } else {
    for (const st of c.stages) {
      checkAllowedKeys(st, STAGE_KEYS, `Cycle(${c.id}).stage(${st?.id})`);
      registerId(st.id, `cycle(${c.id}).stages`);
      if (typeof st.label !== 'string' || !st.label.trim()) {
        fail(`Cycle ${c.id} stage ${st.id}: missing label`);
      }
      for (const dk of ['start', 'end', 'resultsOn']) {
        if (st[dk] !== undefined && !isValidIsoDate(st[dk])) {
          fail(`Cycle ${c.id} stage ${st.id}: invalid ${dk} "${st[dk]}"`);
        }
      }
    }
  }
  if (!Array.isArray(c.sourceIds)) {
    fail(`Cycle ${c.id}: sourceIds must be an array`);
  } else {
    for (const sid of c.sourceIds) {
      if (!sourcesById.has(sid)) fail(`Cycle ${c.id}: sourceId "${sid}" not found in sources`);
    }
  }
  if (!CONFIDENCES.has(c.confidence)) fail(`Cycle ${c.id}: invalid confidence "${c.confidence}"`);
  if (c.verifiedAt !== undefined) {
    if (!ALLOW_VERIFIED) {
      fail(`Cycle ${c.id}: verifiedAt must be omitted in seed mode (pass --allow-verified after human re-read)`);
    } else if (!isValidIsoDate(c.verifiedAt) || c.verifiedAt > data.asOf) {
      fail(`Cycle ${c.id}: invalid or future verifiedAt "${c.verifiedAt}"`);
    }
  }

  // D-6: closed/unconfirmed cycles have no openAt in the future, and any dated cycle has sourceIds
  const derived = cycleStatus(c, `${data.asOf}T00:00:00Z`);
  if ((c.openAt || c.closeAt) && c.sourceIds.length === 0) {
    fail(`D-6 Cycle ${c.id}: has date fields but empty sourceIds`);
  }
  if ((derived === 'closed' || derived === 'unconfirmed') && c.openAt) {
    if (Date.parse(c.openAt) > Date.parse(`${data.asOf}T23:59:59Z`)) {
      fail(`D-6 Cycle ${c.id}: status is ${derived} but openAt (${c.openAt}) is in the future`);
    }
  }
  // D-11 (extended): statusOverride='closed' needs a sourceIds entry whose source is not a snippet
  if (c.statusOverride === 'closed') {
    const hasNonSnippet = c.sourceIds.some((sid) => {
      const so = sourcesById.get(sid);
      return so && so.readMethod !== 'snippet';
    });
    if (!hasNonSnippet) {
      fail(`D-11 Cycle ${c.id}: statusOverride='closed' requires a sourceIds entry whose source is not a snippet`);
    }
  }
  // D-11: statusOverride='open' requires official sourceIds + note citing current open-acceptance wording
  if (c.statusOverride === 'open') {
    const hasOfficial = c.sourceIds.some((sid) => sourcesById.get(sid)?.type === 'official');
    if (c.sourceIds.length === 0 || !hasOfficial) {
      fail(`D-11 Cycle ${c.id}: statusOverride='open' requires at least one official source in sourceIds`);
    }
    if (typeof c.note !== 'string' || !OPEN_QUOTE_RE.test(c.note)) {
      fail(`D-11 Cycle ${c.id}: statusOverride='open' requires note explicitly citing open/accepted-applications status`);
    }
  }
}

// --- 5. Schemes full validation ---
if (data.schemes.length !== 18) {
  fail(`Expected 18 catalogue schemes (§0.3), got ${data.schemes.length}`);
}

const shippedSchemes = [];
const heldSchemes = [];
const shippedConditionCounts = { open: 0, closed: 0, expected: 0, unconfirmed: 0 };

for (const sc of data.schemes) {
  const provider = providersById.get(sc.providerId);
  if (!provider) {
    fail(`Scheme ${sc.id}: providerId "${sc.providerId}" not found in providers`);
  }
  if (typeof sc.name !== 'string' || !sc.name.trim()) fail(`Scheme ${sc.id}: missing name`);
  if (typeof sc.shortName !== 'string' || !sc.shortName.trim()) fail(`Scheme ${sc.id}: missing shortName`);
  if (!SCHEME_LEVELS.has(sc.level)) fail(`Scheme ${sc.id}: invalid level "${sc.level}"`);
  if (!Array.isArray(sc.destinations) || sc.destinations.length === 0) {
    fail(`Scheme ${sc.id}: destinations must be a non-empty array`);
  }
  if (!TIERS.has(sc.tier)) fail(`Scheme ${sc.id}: invalid tier "${sc.tier}"`);
  if (typeof sc.ships !== 'boolean') fail(`Scheme ${sc.id}: ships must be boolean`);
  if (sc.criteria !== undefined && (!Array.isArray(sc.criteria) || sc.criteria.length === 0)) {
    fail(`Scheme ${sc.id}: criteria must be a non-empty array when present`);
  }
  for (const ck of ['currentCycleId', 'referenceCycleId']) {
    const cyc = cyclesById.get(sc[ck]);
    if (!cyc) fail(`Scheme ${sc.id}: ${ck} "${sc[ck]}" not found in cycles`);
    else if (cyc.schemeId !== sc.id) {
      fail(`Scheme ${sc.id}: ${ck} "${sc[ck]}" belongs to scheme "${cyc.schemeId}"`);
    }
  }

  // Stamp validation + deriveStamp deterministic check (§0.12)
  checkAllowedKeys(sc.stamp, STAMP_KEYS, `Scheme(${sc.id}).stamp`);
  if (sc.stamp && typeof sc.stamp === 'object') {
    const expectedStamp = deriveStamp(sc.id);
    if (typeof sc.stamp.countryText !== 'string' || !sc.stamp.countryText.trim()) {
      fail(`Scheme ${sc.id}: missing stamp.countryText`);
    }
    if (![1, 2, 3, 4].includes(sc.stamp.frameStyle)) {
      fail(`Scheme ${sc.id}: invalid stamp.frameStyle "${sc.stamp.frameStyle}"`);
    }
    if (!PALETTES.includes(sc.stamp.palette)) {
      fail(`Scheme ${sc.id}: invalid stamp.palette "${sc.stamp.palette}"`);
    }
    if (!MOTIFS.includes(sc.stamp.motif)) {
      fail(`Scheme ${sc.id}: invalid stamp.motif "${sc.stamp.motif}"`);
    }
    if (
      sc.stamp.seed !== expectedStamp.seed ||
      sc.stamp.frameStyle !== expectedStamp.frameStyle ||
      sc.stamp.palette !== expectedStamp.palette ||
      sc.stamp.motif !== expectedStamp.motif
    ) {
      fail(`Scheme ${sc.id}: stamp fields do not match deriveStamp("${sc.id}")`);
    }
  }
  if (!Array.isArray(sc.listingNotes)) fail(`Scheme ${sc.id}: listingNotes must be an array`);
  if (sc.notEncoded !== undefined) {
    if (!Array.isArray(sc.notEncoded) || sc.notEncoded.length === 0) {
      fail(`Scheme ${sc.id}: notEncoded must be a non-empty array when present`);
    } else {
      const validCriteria = new Set(sc.criteria ?? []);
      const seenPairs = new Set();
      for (let idx = 0; idx < sc.notEncoded.length; idx++) {
        const entry = sc.notEncoded[idx];
        checkAllowedKeys(entry, NOT_ENCODED_KEYS, `Scheme(${sc.id}).notEncoded[${idx}]`);
        if (!AREAS.has(entry?.area)) {
          fail(`Scheme ${sc.id}: notEncoded[${idx}].area invalid "${entry?.area}"`);
        }
        if (!Array.isArray(entry?.criteria) || entry.criteria.length === 0) {
          fail(`Scheme ${sc.id}: notEncoded[${idx}].criteria must be a non-empty array`);
        } else {
          for (const crit of entry.criteria) {
            if (typeof crit !== 'string' || !crit.trim()) {
              fail(`Scheme ${sc.id}: notEncoded[${idx}].criteria contains invalid value`);
            } else if (!validCriteria.has(crit)) {
              fail(`Scheme ${sc.id}: notEncoded[${idx}] references unknown criterion "${crit}"`);
            }
            const pair = `${entry.area}::${crit}`;
            if (seenPairs.has(pair)) {
              fail(`Scheme ${sc.id}: duplicate notEncoded entry for (${entry.area}, ${crit})`);
            }
            seenPairs.add(pair);
          }
        }
        if (typeof entry?.note !== 'string' || !entry.note.trim()) {
          fail(`Scheme ${sc.id}: notEncoded[${idx}].note must be a non-empty string`);
        } else if (FORBIDDEN_WORD_RE.test(entry.note)) {
          fail(`D-7 Scheme ${sc.id}: notEncoded[${idx}].note contains forbidden word/char: "${entry.note}"`);
        }
      }
    }
  }

  // M-6: officialUrl required on all shipped schemes; whenever present, must match provider.officialDomains
  if (sc.ships && sc.officialUrl === undefined) {
    fail(`Scheme ${sc.id}: shipped scheme must define officialUrl`);
  }
  if (sc.officialUrl !== undefined) {
    const parsed = parseHttpUrl(sc.officialUrl);
    if (!parsed) {
      fail(`Scheme ${sc.id}: invalid officialUrl "${sc.officialUrl}"`);
    } else if (provider && !hostMatchesDomains(parsed.hostname, provider.officialDomains)) {
      fail(
        `M-6 Scheme ${sc.id}: officialUrl host "${parsed.hostname}" does not match provider "${provider.id}" officialDomains ${JSON.stringify(provider.officialDomains)}`
      );
    }
  }

  if (sc.ships) {
    shippedSchemes.push(sc);
    const curCycle = cyclesById.get(sc.currentCycleId);
    if (curCycle) {
      const cond = cycleStatus(curCycle, `${data.asOf}T00:00:00Z`);
      shippedConditionCounts[cond]++;
      // D-5: every shipped scheme has at least one official source
      const hasOfficial = curCycle.sourceIds.some((sid) => sourcesById.get(sid)?.type === 'official');
      if (!hasOfficial) {
        fail(`D-5 Shipped scheme ${sc.id}: current cycle has no source with type 'official'`);
      }
    }
  } else {
    heldSchemes.push(sc);
  }
}

if (shippedSchemes.length !== 15) {
  fail(`Expected 15 shipped schemes (§0.3, D-4), got ${shippedSchemes.length}`);
}
// D-14: no two neighbouring shipped stamps (default Drawer order = data order) share palette and motif
for (let i = 1; i < shippedSchemes.length; i++) {
  const x = shippedSchemes[i - 1].stamp;
  const y = shippedSchemes[i].stamp;
  if (x && y && x.palette === y.palette && x.motif === y.motif) {
    fail(`D-14 Stamps "${shippedSchemes[i - 1].id}" and "${shippedSchemes[i].id}" are neighbours with the same palette (${x.palette}) and motif (${x.motif})`);
  }
}
if (heldSchemes.length !== 3) {
  fail(`Expected 3 held schemes (§0.3), got ${heldSchemes.length}`);
}
const expectedHeld = new Set(['gks-graduate', 'taiwan-icdf', 'singapore-asean']);
for (const hs of heldSchemes) {
  if (!expectedHeld.has(hs.id)) {
    fail(`Unexpected held scheme "${hs.id}" (expected only gks-graduate, taiwan-icdf, singapore-asean)`);
  }
}

// Verify shipped condition counts match §0.3 (Open 2, Closed 6, Expected 1, Unconfirmed 6)
const expectedConds = { open: 2, closed: 6, expected: 1, unconfirmed: 6 };
for (const [k, v] of Object.entries(expectedConds)) {
  if (shippedConditionCounts[k] !== v) {
    fail(
      `Shipped condition count mismatch for "${k}" on ${data.asOf}: expected ${v}, got ${shippedConditionCounts[k]}`
    );
  }
}

// --- 6. Rules validation ---
const rulesById = new Map();
const rulesByScheme = new Map();
const gapActionIdsByScheme = new Map();
const ruleTypesSeen = new Set();
let verifiedByPersonCount = 0;
const declaredSeverityCounts = { blocker: 0, required: 0, advisory: 0 };
const effectiveSeverityCounts = { blocker: 0, required: 0, advisory: 0 };

function validateAppliesWhen(rule) {
  if (rule.appliesWhen === undefined) return;
  const aw = rule.appliesWhen;
  checkAllowedKeys(aw, APPLIES_WHEN_KEYS, `Rule(${rule.id}).appliesWhen`);
  if (typeof aw.field !== 'string' || !VALID_APPLIES_WHEN_FIELDS.has(aw.field)) {
    fail(`Rule ${rule.id}: invalid appliesWhen.field "${aw.field}"`);
  }
  const ops = ['equals', 'in', 'notIn'].filter((k) => aw[k] !== undefined);
  if (ops.length !== 1) {
    fail(`Rule ${rule.id}: appliesWhen must specify exactly one of equals | in | notIn (got ${ops.length})`);
  }
  if (aw.equals !== undefined && typeof aw.equals !== 'string' && typeof aw.equals !== 'boolean') {
    fail(`Rule ${rule.id}: appliesWhen.equals must be string or boolean`);
  }
  for (const op of ['in', 'notIn']) {
    if (aw[op] !== undefined) {
      if (!Array.isArray(aw[op]) || aw[op].length === 0 || !aw[op].every((x) => typeof x === 'string' && x.trim())) {
        fail(`Rule ${rule.id}: appliesWhen.${op} must be a non-empty array of strings`);
      }
    }
  }
}

function validateCycleAnchor(rule, anchorFrom, propName) {
  if (typeof anchorFrom !== 'string' || !anchorFrom.startsWith('cycle.')) return;
  const scheme = schemesById.get(rule.schemeId);
  const refCycle = scheme ? cyclesById.get(scheme.referenceCycleId) : null;
  if (!refCycle) return;
  const field = anchorFrom.slice('cycle.'.length);
  if (field === 'closeAt') {
    if (!refCycle.closeAt) {
      fail(`C-3 Rule ${rule.id}: ${propName}="cycle.closeAt" but referenceCycle "${refCycle.id}" has no closeAt`);
    }
  } else if (REF_DATE_KEYS.has(field)) {
    if (!refCycle.referenceDates?.[field]) {
      fail(
        `Rule ${rule.id}: ${propName}="cycle.${field}" but referenceCycle "${refCycle.id}" has no referenceDates.${field}`
      );
    }
  } else {
    fail(`Rule ${rule.id}: unknown cycle anchor "${anchorFrom}"`);
  }
}

function validateRuleParams(rule) {
  const p = rule.params;
  if (!p || typeof p !== 'object' || !RULE_TYPES.has(p.type)) {
    fail(`Rule ${rule.id}: invalid or missing params.type "${p?.type}"`);
    return;
  }
  checkAllowedKeys(p, RULE_PARAMS_KEYS[p.type], `Rule(${rule.id}).params`);
  ruleTypesSeen.add(p.type);
  switch (p.type) {
    case 'number_min':
      if (p.field !== 'gpa') fail(`Rule ${rule.id}: number_min.field must be 'gpa'`);
      if (p.scale !== '4.0') fail(`Rule ${rule.id}: number_min.scale must be '4.0'`);
      if (p.lookupBy !== undefined) {
        if (!Array.isArray(p.lookupBy) || !p.lookupBy.every((x) => ['level', 'criterion', 'track'].includes(x))) {
          fail(`Rule ${rule.id}: invalid number_min.lookupBy`);
        }
      }
      if (!p.table || typeof p.table !== 'object' || Object.keys(p.table).length === 0) {
        fail(`Rule ${rule.id}: number_min.table must be non-empty object`);
      } else {
        for (const [k, v] of Object.entries(p.table)) {
          if (typeof v !== 'string' || !/^\d+(?:\.\d+)?$/.test(v)) {
            fail(`Rule ${rule.id}: number_min.table["${k}"] must be decimal string (§0.13), got ${JSON.stringify(v)}`);
          }
        }
      }
      break;
    case 'enum_in': {
      if (typeof p.field !== 'string' || !p.field) fail(`Rule ${rule.id}: enum_in.field required`);
      const hasFlat = p.allowed !== undefined;
      const hasCtx = p.lookupBy !== undefined || p.allowedByContext !== undefined;
      if (hasFlat && hasCtx) {
        fail(`C-1 Rule ${rule.id}: enum_in must use EITHER flat "allowed" OR contextual "lookupBy"+"allowedByContext", not both`);
      } else if (!hasFlat && !hasCtx) {
        fail(`C-1 Rule ${rule.id}: enum_in requires either "allowed" or "lookupBy"+"allowedByContext"`);
      } else if (hasFlat) {
        if (!Array.isArray(p.allowed) || p.allowed.length === 0 || !p.allowed.every((x) => typeof x === 'string' && x)) {
          fail(`Rule ${rule.id}: enum_in.allowed must be a non-empty array of strings`);
        }
      } else {
        if (!Array.isArray(p.lookupBy) || p.lookupBy.length === 0) {
          fail(`C-1 Rule ${rule.id}: contextual enum_in requires non-empty lookupBy`);
        }
        if (!p.allowedByContext || typeof p.allowedByContext !== 'object' || Array.isArray(p.allowedByContext) || Object.keys(p.allowedByContext).length === 0) {
          fail(`C-1 Rule ${rule.id}: contextual enum_in requires non-empty allowedByContext map`);
        } else {
          for (const [ck, vals] of Object.entries(p.allowedByContext)) {
            if (!Array.isArray(vals) || vals.length === 0 || !vals.every((x) => typeof x === 'string' && x)) {
              fail(`C-1 Rule ${rule.id}: enum_in.allowedByContext["${ck}"] must be a non-empty string array`);
            }
          }
        }
      }
      break;
    }
    case 'must_not':
      if (typeof p.flag !== 'string' || !p.flag) fail(`Rule ${rule.id}: must_not.flag required`);
      if (typeof p.question !== 'string' || !p.question) fail(`Rule ${rule.id}: must_not.question required`);
      if (FORBIDDEN_WORD_RE.test(p.question)) {
        fail(`D-7 Rule ${rule.id}: must_not.question contains forbidden word/char: "${p.question}"`);
      }
      break;
    case 'age_max_on_date':
      if (p.refDateFrom !== 'cycle.ageOn') fail(`Rule ${rule.id}: age_max_on_date.refDateFrom must be 'cycle.ageOn'`);
      validateCycleAnchor(rule, p.refDateFrom, 'params.refDateFrom');
      if (!Array.isArray(p.lookupBy) || !p.lookupBy.every((x) => ['level', 'criterion'].includes(x))) {
        fail(`Rule ${rule.id}: invalid age_max_on_date.lookupBy`);
      }
      if (!p.table || typeof p.table !== 'object' || Object.keys(p.table).length === 0) {
        fail(`Rule ${rule.id}: age_max_on_date.table must be non-empty object`);
      } else {
        for (const [k, v] of Object.entries(p.table)) {
          if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) {
            fail(`Rule ${rule.id}: age_max_on_date.table["${k}"] must be positive integer`);
          }
        }
      }
      break;
    case 'born_on_or_after':
      if (!isValidIsoDate(p.date)) fail(`Rule ${rule.id}: born_on_or_after.date invalid IsoDate "${p.date}"`);
      break;
    case 'date_valid_on':
      if (!['test', 'document'].includes(p.of)) fail(`Rule ${rule.id}: date_valid_on.of must be 'test'|'document'`);
      if (p.anchorFrom !== undefined && !['cycle.testValidAnchor', 'plannedSubmission'].includes(p.anchorFrom)) {
        fail(`Rule ${rule.id}: invalid date_valid_on.anchorFrom "${p.anchorFrom}"`);
      }
      if (p.anchorFrom !== undefined) validateCycleAnchor(rule, p.anchorFrom, 'params.anchorFrom');
      if (p.floor !== undefined && !isValidIsoDate(p.floor)) {
        fail(`Rule ${rule.id}: invalid date_valid_on.floor "${p.floor}"`);
      }
      if (p.anchorFrom === undefined && p.floor === undefined) {
        fail(`Rule ${rule.id}: date_valid_on requires anchorFrom or floor`);
      }
      if (p.windowYears !== undefined && (typeof p.windowYears !== 'number' || p.windowYears <= 0)) {
        fail(`Rule ${rule.id}: invalid date_valid_on.windowYears`);
      }
      if (typeof p.inclusive !== 'boolean') fail(`Rule ${rule.id}: date_valid_on.inclusive must be boolean`);
      break;
    case 'test_requirement':
      if (!Array.isArray(p.contextBy) || !p.contextBy.every((x) => ['studyLocation', 'level', 'track'].includes(x))) {
        fail(`Rule ${rule.id}: invalid test_requirement.contextBy`);
      }
      if (p.minComponent !== undefined && (typeof p.minComponent !== 'string' || !/^\d+(?:\.\d+)?$/.test(p.minComponent))) {
        fail(`Rule ${rule.id}: test_requirement.minComponent must be decimal string (§0.12/§0.13), got ${JSON.stringify(p.minComponent)}`);
      }
      if (!Array.isArray(p.accepted) || p.accepted.length === 0) {
        fail(`Rule ${rule.id}: test_requirement.accepted must be non-empty array`);
      } else {
        for (const acc of p.accepted) {
          checkAllowedKeys(acc, new Set(['test', 'scale', 'ordinal', 'minByContext']), `Rule(${rule.id}).params.accepted`);
          if (typeof acc.test !== 'string' || !acc.test) fail(`Rule ${rule.id}: accepted[].test required`);
          if (typeof acc.scale !== 'string' || !acc.scale) fail(`Rule ${rule.id}: accepted[].scale required`);
          if (acc.ordinal !== undefined) {
            if (
              !Array.isArray(acc.ordinal) ||
              acc.ordinal.length === 0 ||
              !acc.ordinal.every((x) => typeof x === 'string' && x.trim()) ||
              new Set(acc.ordinal).size !== acc.ordinal.length
            ) {
              fail(`Rule ${rule.id}: accepted[${acc.test}].ordinal must be a non-empty array of unique non-empty strings`);
            }
          }
          if (!acc.minByContext || typeof acc.minByContext !== 'object' || Object.keys(acc.minByContext).length === 0) {
            fail(`Rule ${rule.id}: accepted[${acc.test}].minByContext must be non-empty`);
          } else {
            for (const [ck, cv] of Object.entries(acc.minByContext)) {
              if (typeof cv !== 'string' || !cv.trim()) {
                fail(`Rule ${rule.id}: accepted[${acc.test}].minByContext["${ck}"] must be non-empty string`);
              } else if (Array.isArray(acc.ordinal) && !acc.ordinal.includes(cv)) {
                fail(`Rule ${rule.id}: accepted[${acc.test}].minByContext["${ck}"]="${cv}" not found in ordinal ${JSON.stringify(acc.ordinal)}`);
              }
            }
          }
        }
      }
      break;
    case 'waiver_if':
      if (!p.when || p.when.flag !== 'hasUnconditionalLoA' || p.when.equals !== true) {
        fail(`Rule ${rule.id}: waiver_if.when must match §0.12 { flag: 'hasUnconditionalLoA', equals: true }`);
      }
      if (!Array.isArray(p.waives) || p.waives.length === 0) {
        fail(`Rule ${rule.id}: waiver_if.waives must be non-empty array`);
      }
      break;
    case 'document_required':
      if (!Array.isArray(p.items) || p.items.length === 0) {
        fail(`Rule ${rule.id}: document_required.items must be non-empty array`);
      } else {
        for (const it of p.items) {
          checkAllowedKeys(it, new Set(['key', 'label']), `Rule(${rule.id}).params.items`);
          if (typeof it.key !== 'string' || !it.key || typeof it.label !== 'string' || !it.label) {
            fail(`Rule ${rule.id}: document_required item missing key/label`);
          }
        }
      }
      if (p.minCount !== undefined && (typeof p.minCount !== 'number' || p.minCount < 1)) {
        fail(`Rule ${rule.id}: invalid document_required.minCount`);
      }
      break;
    case 'commitment':
      if (typeof p.key !== 'string' || !p.key) fail(`Rule ${rule.id}: commitment.key required`);
      if (p.minYears !== undefined && (typeof p.minYears !== 'number' || p.minYears <= 0)) {
        fail(`Rule ${rule.id}: invalid commitment.minYears`);
      }
      if (p.noBond !== undefined && typeof p.noBond !== 'boolean') {
        fail(`Rule ${rule.id}: commitment.noBond must be boolean`);
      }
      break;
    case 'manual_check':
      if (typeof p.prompt !== 'string' || !p.prompt.trim()) fail(`Rule ${rule.id}: manual_check.prompt required`);
      if (FORBIDDEN_WORD_RE.test(p.prompt)) {
        fail(`D-7 Rule ${rule.id}: manual_check.prompt contains forbidden word/char: "${p.prompt}"`);
      }
      break;
    case 'years_since':
      if (!['degreeCompletedOn', 'firstDegreeCompletedOn'].includes(p.field)) {
        fail(`Rule ${rule.id}: invalid years_since.field "${p.field}"`);
      }
      if (!['cycle.closeAt', 'cycle.degreeCutoffDate', 'plannedSubmission'].includes(p.anchorFrom)) {
        fail(`Rule ${rule.id}: invalid years_since.anchorFrom "${p.anchorFrom}"`);
      }
      validateCycleAnchor(rule, p.anchorFrom, 'params.anchorFrom');
      // A degree-cutoff anchor already encodes the duration (degreeCompletedOn <= cutoff, convention 14),
      // so only the other anchors need a minYears/maxYears bound.
      if (p.anchorFrom !== 'cycle.degreeCutoffDate' && p.minYears === undefined && p.maxYears === undefined) {
        fail(`Rule ${rule.id}: years_since requires minYears or maxYears`);
      }
      break;
    case 'hours_calculator':
      if (typeof p.minHours !== 'number' || p.minHours <= 0) fail(`Rule ${rule.id}: invalid minHours`);
      if (typeof p.minSpanMonths !== 'number' || p.minSpanMonths <= 0) fail(`Rule ${rule.id}: invalid minSpanMonths`);
      if (typeof p.maxPeriods !== 'number' || p.maxPeriods <= 0) fail(`Rule ${rule.id}: invalid maxPeriods`);
      if (!['afterDegree', 'any'].includes(p.includeWindow)) fail(`Rule ${rule.id}: invalid includeWindow`);
      if (!Array.isArray(p.includeTypes) || !p.includeTypes.every((x) => WORK_TYPES.has(x))) {
        fail(`Rule ${rule.id}: invalid hours_calculator.includeTypes`);
      }
      break;
  }
}

for (const r of data.rules) {
  checkAllowedKeys(r, RULE_KEYS, `Rule(${r?.id})`);
  registerId(r.id, 'rules');
  rulesById.set(r.id, r);
  if (!rulesByScheme.has(r.schemeId)) rulesByScheme.set(r.schemeId, []);
  rulesByScheme.get(r.schemeId).push(r);

  const scheme = schemesById.get(r.schemeId);
  if (!scheme) {
    fail(`Rule ${r.id}: schemeId "${r.schemeId}" not found in schemes`);
  } else if (scheme.tier === 'C' || !scheme.ships) {
    fail(`Rule ${r.id}: scheme "${r.schemeId}" is Tier ${scheme.tier} (ships=${scheme.ships}) and must have 0 encoded rules`);
  }

  if (!AREAS.has(r.area)) fail(`Rule ${r.id}: invalid area "${r.area}"`);
  if (!SEVERITIES.has(r.severity)) fail(`Rule ${r.id}: invalid severity "${r.severity}"`);
  if (typeof r.statement !== 'string' || !r.statement.trim()) fail(`Rule ${r.id}: missing statement`);
  if (FORBIDDEN_WORD_RE.test(r.statement)) {
    fail(`D-7 Rule ${r.id}: statement contains forbidden word/char: "${r.statement}"`);
  }

  validateAppliesWhen(r);
  validateRuleParams(r);

  if (r.overseasEstimate === true) {
    fail(`Rule ${r.id}: no prototype rule may use overseasEstimate=true (§0.5)`);
  }

  // Source FK (D-2) + M-5 confidence vs readMethod consistency
  const src = sourcesById.get(r.sourceId);
  if (!src) {
    fail(`D-2 Rule ${r.id}: sourceId "${r.sourceId}" not found in sources`);
  } else if (r.confidence === 'high' && !HIGH_CONF_READ_METHODS.has(src.readMethod)) {
    fail(
      `M-5 Rule ${r.id}: confidence='high' requires source readMethod in [raw, rendered], but "${src.id}" has "${src.readMethod}"`
    );
  }
  if (!RULE_CONFIDENCES.has(r.confidence)) {
    fail(`D-2 Rule ${r.id}: confidence must be 'high' or 'medium', got "${r.confidence}"`);
  }

  // Full D-3 validation + seed-mode 0-human-verified guard
  if (r.verifiedAt !== undefined || r.verifiedBy !== undefined) {
    if (!ALLOW_VERIFIED) {
      fail(`Rule ${r.id}: verifiedAt/verifiedBy must be omitted in seed mode (pass --allow-verified after human re-read)`);
    } else {
      if (!isValidIsoDate(r.verifiedAt)) {
        fail(`D-3 Rule ${r.id}: verifiedAt must be a valid IsoDate`);
      } else {
        if (r.verifiedAt > data.asOf) fail(`D-3 Rule ${r.id}: verifiedAt (${r.verifiedAt}) is in the future (> ${data.asOf})`);
        if (src && r.verifiedAt < src.readAt) {
          fail(`D-3 Rule ${r.id}: verifiedAt (${r.verifiedAt}) is before source readAt (${src.readAt})`);
        }
      }
      if (!Array.isArray(r.verifiedBy) || r.verifiedBy.length === 0 || !r.verifiedBy.every((x) => typeof x === 'string' && x.trim())) {
        fail(`D-3 Rule ${r.id}: rule with verifiedAt must have non-empty verifiedBy`);
      }
    }
  }
  // D-13 (spec §0.5 re-read rule): a rule with verifiedAt has confidence 'high' and a source read in full by a person
  if (r.verifiedAt !== undefined) {
    if (r.confidence !== 'high') {
      fail(`D-13 Rule ${r.id}: rule with verifiedAt must have confidence 'high' (re-grade after a full re-read), got "${r.confidence}"`);
    }
    if (src && (src.readBy !== 'person' || !HIGH_CONF_READ_METHODS.has(src.readMethod))) {
      fail(`D-13 Rule ${r.id}: source "${src.id}" must have readBy 'person' and readMethod raw or rendered (got readBy "${src.readBy}", readMethod "${src.readMethod}")`);
    }
  }
  if (isRuleHumanVerified(r)) verifiedByPersonCount++;

  // §0.5 Severity cap
  declaredSeverityCounts[r.severity]++;
  const effSev = effectiveSeverity(r);
  effectiveSeverityCounts[effSev]++;
  if (!isRuleHumanVerified(r) && effSev === 'blocker') {
    fail(`§0.5 Rule ${r.id}: unverified rule has effectiveSeverity 'blocker'`);
  }

  if (typeof r.version !== 'number' || !Number.isInteger(r.version) || r.version < 1) {
    fail(`Rule ${r.id}: version must be integer >= 1`);
  }

  // D-9 & M-4: gapAction check
  if (scheme?.tier === 'A' && canReturnNotMetOrPartly(r) && !r.gapAction) {
    fail(`D-9 Tier A rule ${r.id} can return not_met/partly and must define gapAction`);
  }
  if (r.gapAction) {
    const ga = r.gapAction;
    checkAllowedKeys(ga, GAP_ACTION_KEYS, `Rule(${r.id}).gapAction`);
    registerId(ga.id, `rule(${r.id}).gapAction`);
    if (!gapActionIdsByScheme.has(r.schemeId)) gapActionIdsByScheme.set(r.schemeId, new Set());
    gapActionIdsByScheme.get(r.schemeId).add(ga.id);
    if (typeof ga.label !== 'string' || !ga.label.trim()) fail(`Rule ${r.id}: gapAction.label required`);
    if (FORBIDDEN_WORD_RE.test(ga.label)) {
      fail(`D-7 Rule ${r.id}: gapAction.label contains forbidden word/char: "${ga.label}"`);
    }
    if (ga.leadTimeDays !== null && (typeof ga.leadTimeDays !== 'number' || ga.leadTimeDays < 0)) {
      fail(`Rule ${r.id}: gapAction.leadTimeDays must be non-negative number or null`);
    }
    if (!STATUSES.has(ga.changesVerdictTo)) {
      fail(`Rule ${r.id}: invalid gapAction.changesVerdictTo "${ga.changesVerdictTo}"`);
    } else if (ga.changesVerdictTo === 'not_met') {
      fail(`M-4 Rule ${r.id}: gapAction.changesVerdictTo must not be "not_met"`);
    }
  }
}

// Second pass: waiver targets, gapAction.dependsOn FKs, and C-2 LPDP criteria table coverage
for (const r of data.rules) {
  if (r.params?.type === 'waiver_if') {
    for (const targetId of r.params.waives) {
      const target = rulesById.get(targetId);
      if (!target) fail(`Rule ${r.id}: waiver target "${targetId}" not found in rules`);
      else if (target.schemeId !== r.schemeId) {
        fail(`Rule ${r.id}: waiver target "${targetId}" belongs to scheme "${target.schemeId}"`);
      }
    }
  }
  if (r.gapAction?.dependsOn) {
    const schemeGapIds = gapActionIdsByScheme.get(r.schemeId) ?? new Set();
    for (const depId of r.gapAction.dependsOn) {
      if (!schemeGapIds.has(depId)) {
        fail(`Rule ${r.id}: gapAction.dependsOn "${depId}" not found in scheme "${r.schemeId}"`);
      }
    }
  }
}

// C-2: Verify LPDP *-other-criteria guards and table coverage over every non-excluded scheme criterion
for (const ruleId of [
  'lpdp-age-other-criteria',
  'lpdp-stem-age-other-criteria',
  'lpdp-gpa-other-criteria',
  'lpdp-stem-gpa-other-criteria',
]) {
  const r = rulesById.get(ruleId);
  const sc = r ? schemesById.get(r.schemeId) : null;
  if (!r || !sc?.criteria) continue;
  if (!r.appliesWhen || r.appliesWhen.field !== 'plan.criterion' || !Array.isArray(r.appliesWhen.notIn)) {
    fail(`C-2 Rule ${ruleId}: must guard with appliesWhen { field: 'plan.criterion', notIn: [...] }`);
    continue;
  }
  const excluded = new Set(r.appliesWhen.notIn);
  for (const crit of sc.criteria) {
    for (const lvl of ['S2', 'S3']) {
      const key = `${crit}:${lvl}`;
      const hasKey = Object.prototype.hasOwnProperty.call(r.params.table, key);
      if (excluded.has(crit) && hasKey) {
        fail(`C-2 Rule ${ruleId}: excluded criterion "${crit}" should not appear in table ("${key}")`);
      }
      if (!excluded.has(crit) && !hasKey) {
        fail(`C-2 Rule ${ruleId}: non-excluded criterion key "${key}" missing from table`);
      }
    }
  }
}

// Rule count alignment with the 8 encoded-rule stamps (§0.4)
for (const sc of data.schemes) {
  const count = (rulesByScheme.get(sc.id) ?? []).length;
  const expected = EXPECTED_RULE_COUNTS[sc.id] ?? 0;
  if (count !== expected) {
    fail(`Rule count mismatch for scheme "${sc.id}": expected ${expected}, got ${count}`);
  }
}

// Verify summary-read schemes carry medium confidence in seed mode (§0.4 & M-5)
if (!ALLOW_VERIFIED) {
  for (const schemeId of ['lpdp-stem', 'fulbright-masters', 'chevening']) {
    for (const r of rulesByScheme.get(schemeId) ?? []) {
      if (r.confidence !== 'medium') {
        fail(`§0.4/M-5 ${schemeId} rule ${r.id} must have confidence 'medium' until raw/rendered re-read`);
      }
    }
  }
}

// Verify all 13 §0.6 rule types are exercised in seed data
for (const rt of RULE_TYPES) {
  if (!ruleTypesSeen.has(rt)) {
    fail(`§0.6 Rule type "${rt}" is not used by any rule in schemes.json`);
  }
}

// Verify LPDP return commitment encodes no duration (§0.4)
for (const id of ['lpdp-return-commitment', 'lpdp-stem-return-commitment']) {
  const r = rulesById.get(id);
  if (r?.params?.minYears !== undefined) {
    fail(`§0.4 ${id}: must not encode a numeric minYears duration`);
  }
}

// Verify AAS has no age rule (§0.3, §0.4 — do not borrow LPDP-AA age 42 rule)
for (const r of rulesByScheme.get('australia-awards') ?? []) {
  if (r.params?.type === 'age_max_on_date' || r.params?.type === 'born_on_or_after') {
    fail(`§0.3/§0.4 australia-awards must NOT encode an age rule (found ${r.id})`);
  }
}

// --- 7. Golden cycle boundary checks (G-CYC-1 to G-CYC-7 + date-only closeEndOfMinute, §0.13/§0.14) ---
const fulCyc = cyclesById.get('fulbright-masters-2027');
const aasCyc = cyclesById.get('australia-awards-2028');
const daadCyc = cyclesById.get('daad-epos-2026-27');
const lpdpShareCyc = cyclesById.get('lpdp-share-2026-t2');
const lpdpStemCyc = cyclesById.get('lpdp-stem-2026-t2');
const manaakiCyc = cyclesById.get('manaaki-nz-2027');
const turkiyeCyc = cyclesById.get('turkiye-burslari-2026');

const goldenCycleChecks = [
  ['G-CYC-1', fulCyc, '2027-02-15T16:59:30Z', 'open'],
  ['G-CYC-2', fulCyc, '2027-02-15T17:00:00Z', 'closed'],
  ['G-CYC-3', aasCyc, '2026-11-20T00:00:00Z', 'expected'],
  ['G-CYC-4a', aasCyc, '2027-01-31T16:59:00Z', 'expected'],
  ['G-CYC-4b', aasCyc, '2027-01-31T17:00:00Z', 'open'],
  ['G-CYC-5a', aasCyc, '2027-04-28T03:59:59Z', 'open'],
  ['G-CYC-5b', aasCyc, '2027-04-28T04:00:00Z', 'closed'],
  ['G-CYC-6', daadCyc, '2026-11-20T00:00:00Z', 'unconfirmed'],
  ['G-CYC-DATEONLY-1a', lpdpShareCyc, '2026-07-31T16:59:30Z', 'open'],
  ['G-CYC-DATEONLY-1b', lpdpShareCyc, '2026-07-31T17:00:00Z', 'closed'],
  ['G-CYC-DATEONLY-2a', lpdpStemCyc, '2026-07-31T16:59:30Z', 'open'],
  ['G-CYC-DATEONLY-2b', lpdpStemCyc, '2026-07-31T17:00:00Z', 'closed'],
  // close date only, within 120 days of the close -> open (W10 rule)
  ['G-CYC-DATEONLY-3a', manaakiCyc, '2026-03-31T16:59:30Z', 'open'],
  ['G-CYC-DATEONLY-3c', manaakiCyc, '2025-10-01T00:00:00Z', 'unconfirmed'],
  ['G-CYC-DATEONLY-3b', manaakiCyc, '2026-03-31T17:00:00Z', 'closed'],
  ['G-CYC-DATEONLY-4a', turkiyeCyc, '2026-02-20T23:59:30Z', 'open'],
  ['G-CYC-DATEONLY-4b', turkiyeCyc, '2026-02-21T00:00:00Z', 'closed'],
];
for (const [name, cyc, nowIso, expected] of goldenCycleChecks) {
  if (!cyc) {
    fail(`${name}: cycle missing`);
    continue;
  }
  const actual = cycleStatus(cyc, nowIso);
  if (actual !== expected) {
    fail(`${name}: cycleStatus(${cyc.id}, ${nowIso}) = "${actual}", expected "${expected}"`);
  }
}
if (fulCyc) {
  const { statusOverride: _ignored, ...fulNoOverride } = fulCyc;
  // G-CYC-7 (W10): close date alone, 36 days before the close -> open; 198 days before -> unconfirmed.
  const g7 = cycleStatus(fulNoOverride, '2027-01-10T00:00:00Z');
  if (g7 !== 'open') {
    fail(`G-CYC-7: Fulbright without statusOverride returned "${g7}", expected "open"`);
  }
  const g7far = cycleStatus(fulNoOverride, '2026-08-01T00:00:00Z');
  if (g7far !== 'unconfirmed') {
    fail(`G-CYC-7b: Fulbright without statusOverride far from the close returned "${g7far}", expected "unconfirmed"`);
  }
}

// --- 8. End-to-end mini-simulation regression checks (C-1, C-2, C-3, M-2, M-3, §0.13 items 16-17) ---
function getField(dossier, path) {
  return path.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), dossier);
}
function evalAppliesWhen(aw, dossier) {
  if (!aw) return { state: 'applies' };
  const v = getField(dossier, aw.field);
  if (v === undefined) return { state: 'missing', reasonCode: 'INPUT_MISSING' };
  if (v === null) return { state: 'missing', reasonCode: 'DONT_KNOW' };
  let matches = true;
  if (aw.equals !== undefined) matches = v === aw.equals;
  else if (aw.in !== undefined) matches = aw.in.includes(v);
  else if (aw.notIn !== undefined) matches = !aw.notIn.includes(v);
  return { state: matches ? 'applies' : 'not_applicable' };
}
function isNotEncodedForCriterion(scheme, rule, dossier) {
  if (!scheme.notEncoded || !rule.appliesWhen || rule.appliesWhen.field !== 'plan.criterion') {
    return false;
  }
  const crit = dossier.plan?.criterion;
  if (typeof crit !== 'string') return false;
  return scheme.notEncoded.some((entry) => entry.area === rule.area && entry.criteria.includes(crit));
}
function parseHundredths(str) {
  const [a, b = ''] = String(str).split('.');
  return Number(a) * 100 + Number(b.padEnd(2, '0').slice(0, 2));
}
function yearsCompleted(fromIso, toIso) {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  let y = ty - fy;
  if (tm < fm || (tm === fm && td < fd)) y--;
  return y;
}
function shiftYears(iso, deltaYears) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${String(y + deltaYears).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
function simulateScheme(schemeId, dossier) {
  const sc = schemesById.get(schemeId);
  const cyc = cyclesById.get(sc.referenceCycleId);
  const rules = rulesByScheme.get(schemeId) ?? [];
  const waivedBy = new Map();
  for (const r of rules) {
    if (r.params.type === 'waiver_if' && dossier.flags?.[r.params.when.flag] === r.params.when.equals) {
      for (const wid of r.params.waives) waivedBy.set(wid, r.params.when.flag);
    }
  }
  const results = new Map();
  let qualifyingTests = [];
  for (const r of rules) {
    // Convention 7 & 16: waivers resolve first; real waivers stay not_applicable
    if (waivedBy.has(r.id)) {
      results.set(r.id, { status: 'not_applicable', reasonCode: `WAIVED_BY_${waivedBy.get(r.id)}` });
      continue;
    }
    const awEval = evalAppliesWhen(r.appliesWhen, dossier);
    if (awEval.state === 'missing') {
      results.set(r.id, { status: 'unknown', reasonCode: awEval.reasonCode });
      continue;
    }
    if (awEval.state === 'not_applicable') {
      if (isNotEncodedForCriterion(sc, r, dossier)) {
        results.set(r.id, { status: 'unknown', reasonCode: 'NOT_ENCODED_FOR_CRITERION' });
      } else {
        results.set(r.id, { status: 'not_applicable', reasonCode: 'NOT_APPLICABLE' });
      }
      continue;
    }
    const p = r.params;
    switch (p.type) {
      case 'enum_in': {
        const val = getField(dossier, p.field);
        if (val == null) {
          results.set(r.id, { status: 'unknown', reasonCode: val === null ? 'DONT_KNOW' : 'INPUT_MISSING' });
        } else if (p.allowedByContext) {
          const ctxKey = p.lookupBy.map((k) => dossier.plan?.[k]).join(':');
          const allowed = p.allowedByContext[ctxKey];
          results.set(r.id, {
            status: !allowed ? 'unknown' : allowed.includes(val) ? 'met' : 'not_met',
            reasonCode: !allowed ? 'INPUT_MISSING' : allowed.includes(val) ? 'ENUM_ALLOWED' : 'ENUM_NOT_ALLOWED',
          });
        } else {
          results.set(r.id, {
            status: p.allowed.includes(val) ? 'met' : 'not_met',
            reasonCode: p.allowed.includes(val) ? 'ENUM_ALLOWED' : 'ENUM_NOT_ALLOWED',
          });
        }
        break;
      }
      case 'age_max_on_date': {
        const refDate = cyc.referenceDates.ageOn;
        const key = p.lookupBy.length ? p.lookupBy.map((k) => dossier.plan?.[k]).join(':') : 'default';
        const maxAge = p.table[key];
        if (!dossier.birthDate || !refDate || maxAge === undefined) {
          results.set(r.id, { status: 'unknown', reasonCode: 'INPUT_MISSING' });
        } else {
          const ok = yearsCompleted(dossier.birthDate, refDate) <= maxAge;
          results.set(r.id, { status: ok ? 'met' : 'not_met', reasonCode: ok ? 'AGE_WITHIN_MAX' : 'AGE_ABOVE_MAX' });
        }
        break;
      }
      case 'number_min': {
        const gpa = dossier.degree?.gpa;
        const key = p.lookupBy?.length ? p.lookupBy.map((k) => dossier.plan?.[k]).join(':') : 'default';
        const minStr = p.table[key];
        if (!gpa || minStr === undefined) {
          results.set(r.id, { status: 'unknown', reasonCode: 'INPUT_MISSING' });
        } else if (gpa.scale !== p.scale) {
          results.set(r.id, { status: 'unknown', reasonCode: 'SCALE_UNSUPPORTED' });
        } else {
          const ok = parseHundredths(gpa.value) >= parseHundredths(minStr);
          results.set(r.id, { status: ok ? 'met' : 'not_met', reasonCode: ok ? 'GPA_AT_OR_ABOVE_MIN' : 'GPA_BELOW_MIN' });
        }
        break;
      }
      case 'test_requirement': {
        const ctxKey = p.contextBy.length ? p.contextBy.map((k) => dossier.plan?.[k]).join(':') : 'default';
        let missingComponent = false;
        qualifyingTests = (dossier.tests ?? []).filter((t) => {
          const matchingAccepted = p.accepted.filter((a) => a.test === t.test && (!t.scale || a.scale === t.scale));
          if (matchingAccepted.length === 0) return false;
          return matchingAccepted.some((a) => {
            const minVal = a.minByContext[ctxKey];
            if (minVal === undefined) return false;
            const overallOk = Array.isArray(a.ordinal)
              ? a.ordinal.indexOf(t.score) >= a.ordinal.indexOf(minVal) && a.ordinal.indexOf(t.score) !== -1
              : parseHundredths(t.score) >= parseHundredths(minVal);
            if (!overallOk) return false;
            if (p.minComponent !== undefined) {
              if (t.lowestBand == null) {
                missingComponent = true;
                return false;
              }
              return parseHundredths(t.lowestBand) >= parseHundredths(p.minComponent);
            }
            return true;
          });
        });
        if (qualifyingTests.length > 0) {
          results.set(r.id, { status: 'met', reasonCode: 'TEST_SCORE_MET' });
        } else if (missingComponent) {
          results.set(r.id, { status: 'unknown', reasonCode: 'INPUT_MISSING' });
        } else {
          results.set(r.id, { status: 'not_met', reasonCode: 'SCORE_BELOW_MIN' });
        }
        break;
      }
      case 'date_valid_on': {
        if (qualifyingTests.length === 0) {
          results.set(r.id, { status: 'unknown', reasonCode: 'DEPENDS_ON_SCORE' });
          break;
        }
        const anchor =
          p.anchorFrom === 'cycle.testValidAnchor'
            ? cyc.referenceDates.testValidAnchor
            : dossier.plan?.plannedSubmission;
        const earliest = p.floor ?? (anchor ? shiftYears(anchor, -p.windowYears) : null);
        if (!earliest) {
          results.set(r.id, { status: 'unknown', reasonCode: 'INPUT_MISSING' });
          break;
        }
        const ok = qualifyingTests.some((t) => {
          const dt = p.floor ? t.issuedOn ?? t.takenOn : t.takenOn;
          return dt ? (p.inclusive ? dt >= earliest : dt > earliest) : false;
        });
        results.set(r.id, { status: ok ? 'met' : 'not_met', reasonCode: ok ? 'TEST_VALID' : 'TEST_EXPIRED' });
        break;
      }
      case 'waiver_if':
        results.set(r.id, {
          status: dossier.flags?.[p.when.flag] === p.when.equals ? 'met' : 'not_applicable',
          reasonCode: dossier.flags?.[p.when.flag] === p.when.equals ? 'WAIVER_APPLIED' : 'NOT_APPLICABLE',
        });
        break;
      case 'document_required': {
        const vals = p.items.map((it) => dossier.documentsReady?.[it.key]);
        if (vals.some((v) => v === undefined || v === null)) {
          results.set(r.id, { status: 'unknown', reasonCode: 'INPUT_MISSING' });
        } else if (vals.every((v) => v === true)) {
          results.set(r.id, { status: 'met', reasonCode: 'DOCS_READY' });
        } else if (vals.every((v) => v === false)) {
          results.set(r.id, { status: 'not_met', reasonCode: 'DOCS_MISSING' });
        } else {
          results.set(r.id, { status: 'partly', reasonCode: 'DOCS_PARTIAL' });
        }
        break;
      }
      case 'commitment':
        results.set(r.id, {
          status: p.noBond ? 'not_applicable' : dossier.commitments?.[p.key] ? 'met' : 'not_met',
          reasonCode: p.noBond ? 'NO_SERVICE_BOND' : dossier.commitments?.[p.key] ? 'COMMITMENT_ACCEPTED' : 'COMMITMENT_NOT_ACCEPTED',
        });
        break;
      case 'manual_check':
        results.set(r.id, { status: 'unknown', reasonCode: 'MANUAL_REVIEW' });
        break;
      case 'years_since': {
        const dt = p.field === 'degreeCompletedOn' ? dossier.degree?.completedOn : dossier.degree?.firstCompletedOn;
        const anchor =
          p.anchorFrom === 'plannedSubmission'
            ? dossier.plan?.plannedSubmission
            : p.anchorFrom === 'cycle.degreeCutoffDate'
              ? cyc.referenceDates.degreeCutoffDate
              : cyc.closeAt?.slice(0, 10);
        if (!dt || !anchor) {
          results.set(r.id, { status: 'unknown', reasonCode: 'INPUT_MISSING' });
        } else if (p.anchorFrom === 'cycle.degreeCutoffDate') {
          const ok = dt <= anchor;
          results.set(r.id, { status: ok ? 'met' : 'not_met', reasonCode: ok ? 'DEGREE_AGE_MET' : 'DEGREE_TOO_RECENT' });
        } else {
          const yrs = yearsCompleted(dt, anchor);
          const minOk = p.minYears === undefined || yrs >= p.minYears;
          const maxOk = p.maxYears === undefined || yrs <= p.maxYears;
          const ok = minOk && maxOk;
          results.set(r.id, { status: ok ? 'met' : 'not_met', reasonCode: ok ? 'YEARS_MET' : 'YEARS_OUT_OF_RANGE' });
        }
        break;
      }
      default:
        results.set(r.id, { status: 'unknown', reasonCode: 'UNHANDLED' });
    }
  }
  return results;
}

// SIM-1: G-SUM-6 LPDP SHARE Umum S2 holding prior S2, no LoA, 4 universal docs ready
const simLpdpUmum = simulateScheme('lpdp-share', {
  citizenship: 'ID',
  birthDate: '1995-01-01',
  plan: { level: 'S2', studyLocation: 'domestic', criterion: 'umum' },
  degree: { level: 'S2', gpa: { value: '3.50', scale: '4.0' } },
  tests: [{ test: 'IELTS', score: '6.5', scale: '0-9', takenOn: '2025-05-01' }],
  flags: { hasUnconditionalLoA: false },
  documentsReady: { ktp: true, diploma_or_skl: true, transcript: true, commitment_essay: true },
  commitments: { lpdp_return_and_serve: true },
});
if (simLpdpUmum.get('lpdp-prior-degree')?.status !== 'not_met') {
  fail(`SIM-1 (C-1): LPDP S2 applicant holding S2 expected not_met, got ${simLpdpUmum.get('lpdp-prior-degree')?.status}`);
}
for (const naId of ['lpdp-age-other-criteria', 'lpdp-gpa-other-criteria', 'lpdp-loa-unconditional']) {
  if (simLpdpUmum.get(naId)?.status !== 'not_applicable') {
    fail(`SIM-1 (C-2/M-3): ${naId} expected not_applicable for Umum without LoA, got ${simLpdpUmum.get(naId)?.status}`);
  }
}
if (simLpdpUmum.get('lpdp-documents-core')?.status !== 'met') {
  fail(`SIM-1 (M-2): lpdp-documents-core with 4 universal docs expected met, got ${simLpdpUmum.get('lpdp-documents-core')?.status}`);
}
const sim1MissingOrUnknown = [...simLpdpUmum.values()].filter((r) => r.status === 'not_met' || r.status === 'unknown').length;
if (sim1MissingOrUnknown !== 1) {
  fail(`SIM-1 (G-SUM-6): expected exactly 1 Missing/Unknown (lpdp-prior-degree), got ${sim1MissingOrUnknown}`);
}

// SIM-2: G-NOTENC-1 LPDP SHARE non-Umum (cpns_pns S2, no LoA) -> test rules unknown NOT_ENCODED_FOR_CRITERION; other-criteria met; umum age/gpa stay not_applicable
const simLpdpCpns = simulateScheme('lpdp-share', {
  citizenship: 'ID',
  birthDate: '1989-12-31',
  plan: { level: 'S2', studyLocation: 'domestic', criterion: 'cpns_pns' },
  degree: { level: 'S1', gpa: { value: '3.10', scale: '4.0' } },
  tests: [],
  flags: { hasUnconditionalLoA: false },
  documentsReady: { ktp: true, diploma_or_skl: true, transcript: true, commitment_essay: true },
  commitments: { lpdp_return_and_serve: true },
});
for (const testRuleId of ['lpdp-test-accepted-min-umum', 'lpdp-test-valid']) {
  const res = simLpdpCpns.get(testRuleId);
  if (res?.status !== 'unknown' || res?.reasonCode !== 'NOT_ENCODED_FOR_CRITERION') {
    fail(`SIM-2 (G-NOTENC-1): ${testRuleId} expected unknown/NOT_ENCODED_FOR_CRITERION for cpns_pns, got ${res?.status}/${res?.reasonCode}`);
  }
}
for (const realNaId of ['lpdp-age-umum', 'lpdp-gpa-umum', 'lpdp-loa-unconditional']) {
  if (simLpdpCpns.get(realNaId)?.status !== 'not_applicable') {
    fail(`SIM-2 (Conv 16): ${realNaId} expected not_applicable for cpns_pns without LoA, got ${simLpdpCpns.get(realNaId)?.status}`);
  }
}
if (simLpdpCpns.get('lpdp-age-other-criteria')?.status !== 'met' || simLpdpCpns.get('lpdp-gpa-other-criteria')?.status !== 'met') {
  fail(`SIM-2 (C-2): cpns_pns age/gpa other-criteria expected met`);
}

// SIM-2b: Convention 7 & 16 — Unconditional LoA waiver still yields not_applicable over notEncoded for cpns_pns
const simLpdpCpnsLoa = simulateScheme('lpdp-share', {
  citizenship: 'ID',
  birthDate: '1989-12-31',
  plan: { level: 'S2', studyLocation: 'domestic', criterion: 'cpns_pns' },
  degree: { level: 'S1', gpa: { value: '3.10', scale: '4.0' } },
  tests: [],
  flags: { hasUnconditionalLoA: true },
  documentsReady: { ktp: true, diploma_or_skl: true, transcript: true, commitment_essay: true },
  commitments: { lpdp_return_and_serve: true },
});
for (const testRuleId of ['lpdp-test-accepted-min-umum', 'lpdp-test-valid']) {
  const res = simLpdpCpnsLoa.get(testRuleId);
  if (res?.status !== 'not_applicable' || res?.reasonCode !== 'WAIVED_BY_hasUnconditionalLoA') {
    fail(`SIM-2b (Conv 7/16): ${testRuleId} with Unconditional LoA expected not_applicable/WAIVED_BY_hasUnconditionalLoA, got ${res?.status}/${res?.reasonCode}`);
  }
}

// SIM-3: G-NOTENC-2 LPDP SHARE afirmasi_papua -> GPA and test rules unknown NOT_ENCODED_FOR_CRITERION; age-umum stays not_applicable
const simLpdpPapua = simulateScheme('lpdp-share', {
  citizenship: 'ID',
  birthDate: '1985-01-01',
  plan: { level: 'S2', studyLocation: 'domestic', criterion: 'afirmasi_papua' },
  degree: { level: 'S1', gpa: { value: '2.20', scale: '4.0' } },
  tests: [],
  flags: { hasUnconditionalLoA: false },
  documentsReady: { ktp: true, diploma_or_skl: true, transcript: true, commitment_essay: true },
  commitments: { lpdp_return_and_serve: true },
});
for (const notEncId of ['lpdp-gpa-other-criteria', 'lpdp-gpa-umum', 'lpdp-test-accepted-min-umum', 'lpdp-test-valid']) {
  const res = simLpdpPapua.get(notEncId);
  if (res?.status !== 'unknown' || res?.reasonCode !== 'NOT_ENCODED_FOR_CRITERION') {
    fail(`SIM-3 (G-NOTENC-2): ${notEncId} expected unknown/NOT_ENCODED_FOR_CRITERION for afirmasi_papua, got ${res?.status}/${res?.reasonCode}`);
  }
}
if (simLpdpPapua.get('lpdp-age-umum')?.status !== 'not_applicable' || simLpdpPapua.get('lpdp-age-other-criteria')?.status !== 'met') {
  fail(`SIM-3 (Conv 16): afirmasi_papua age rules expected not_applicable/met, got ${simLpdpPapua.get('lpdp-age-umum')?.status}/${simLpdpPapua.get('lpdp-age-other-criteria')?.status}`);
}

// SIM-3b: LPDP STEM mirrors LPDP SHARE notEncoded behaviour for cpns_pns and afirmasi_papua
const simStemCpns = simulateScheme('lpdp-stem', {
  citizenship: 'ID',
  birthDate: '1989-12-31',
  plan: { level: 'S2', studyLocation: 'domestic', criterion: 'cpns_pns' },
  degree: { level: 'S1', gpa: { value: '3.10', scale: '4.0' } },
  tests: [],
  flags: { hasUnconditionalLoA: false },
  documentsReady: { ktp: true, diploma_or_skl: true, transcript: true, commitment_essay: true },
  commitments: { lpdp_stem_return_and_serve: true },
});
if (simStemCpns.get('lpdp-stem-test-accepted-min-umum')?.reasonCode !== 'NOT_ENCODED_FOR_CRITERION') {
  fail(`SIM-3b: lpdp-stem-test-accepted-min-umum expected NOT_ENCODED_FOR_CRITERION for cpns_pns, got ${simStemCpns.get('lpdp-stem-test-accepted-min-umum')?.reasonCode}`);
}
const simStemPapua = simulateScheme('lpdp-stem', {
  citizenship: 'ID',
  birthDate: '1985-01-01',
  plan: { level: 'S2', studyLocation: 'domestic', criterion: 'afirmasi_papua' },
  degree: { level: 'S1', gpa: { value: '2.20', scale: '4.0' } },
  tests: [],
  flags: { hasUnconditionalLoA: false },
  documentsReady: { ktp: true, diploma_or_skl: true, transcript: true, commitment_essay: true },
  commitments: { lpdp_stem_return_and_serve: true },
});
if (simStemPapua.get('lpdp-stem-gpa-other-criteria')?.reasonCode !== 'NOT_ENCODED_FOR_CRITERION') {
  fail(`SIM-3b: lpdp-stem-gpa-other-criteria expected NOT_ENCODED_FOR_CRITERION for afirmasi_papua, got ${simStemPapua.get('lpdp-stem-gpa-other-criteria')?.reasonCode}`);
}

// SIM-4: AAS PhD applicant with only S1 -> not_met
const simAasPhd = simulateScheme('australia-awards', {
  citizenship: 'ID',
  plan: { level: 'S3', track: 'non_targeted' },
  degree: { level: 'S1', gpa: { value: '3.50', scale: '4.0' } },
  tests: [{ test: 'IELTS', score: '6.5', scale: '0-9', takenOn: '2026-06-01' }],
  flags: { hasAasExclusion: false },
  documentsReady: { referee_report_1: true, referee_report_2: true },
});
if (simAasPhd.get('aas-degree-prerequisite')?.status !== 'not_met') {
  fail(`SIM-4 (C-1): AAS PhD with S1 expected not_met, got ${simAasPhd.get('aas-degree-prerequisite')?.status}`);
}

// SIM-5: DAAD EPOS with plannedSubmission
const simDaadPass = simulateScheme('daad-epos', {
  plan: { plannedSubmission: '2026-11-20' },
  degree: { completedOn: '2022-07-01', firstCompletedOn: '2022-07-01' },
});
const simDaadFail = simulateScheme('daad-epos', {
  plan: { plannedSubmission: '2026-11-20' },
  degree: { completedOn: '2018-07-01', firstCompletedOn: '2025-07-01' },
});
if (simDaadPass.get('daad-degree-age')?.status !== 'met' || simDaadPass.get('daad-work')?.status !== 'met') {
  fail(`SIM-5a (C-3): DAAD EPOS valid dates expected met/met, got ${simDaadPass.get('daad-degree-age')?.status}/${simDaadPass.get('daad-work')?.status}`);
}
if (simDaadFail.get('daad-degree-age')?.status !== 'not_met' || simDaadFail.get('daad-work')?.status !== 'not_met') {
  fail(`SIM-5b (C-3): DAAD EPOS out-of-range dates expected not_met/not_met, got ${simDaadFail.get('daad-degree-age')?.status}/${simDaadFail.get('daad-work')?.status}`);
}

// SIM-6: §0.13 item 17 — MEXT JLPT ordinal scale (G-MEXT-T5/T6) and LPDP-AA minComponent (G-LAA-1/2)
const simMextN1 = simulateScheme('mext-research', {
  tests: [{ test: 'JLPT', score: 'N1', scale: 'N5-N1', issuedOn: '2025-03-01' }],
});
const simMextN3 = simulateScheme('mext-research', {
  tests: [{ test: 'JLPT', score: 'N3', scale: 'N5-N1', issuedOn: '2025-03-01' }],
});
if (simMextN1.get('mext-test-min')?.status !== 'met' || simMextN1.get('mext-test-valid')?.status !== 'met') {
  fail(`SIM-6a (G-MEXT-T5): MEXT JLPT N1 expected met/met, got ${simMextN1.get('mext-test-min')?.status}/${simMextN1.get('mext-test-valid')?.status}`);
}
if (simMextN3.get('mext-test-min')?.status !== 'not_met' || simMextN3.get('mext-test-valid')?.status !== 'unknown') {
  fail(`SIM-6b (G-MEXT-T6): MEXT JLPT N3 expected not_met/unknown, got ${simMextN3.get('mext-test-min')?.status}/${simMextN3.get('mext-test-valid')?.status}`);
}
const simLaaLowBand = simulateScheme('lpdp-australia-awards', {
  tests: [{ test: 'IELTS', score: '6.5', scale: '0-9', lowestBand: '5.5', takenOn: '2025-05-01' }],
});
const simLaaNoBand = simulateScheme('lpdp-australia-awards', {
  tests: [{ test: 'IELTS', score: '6.5', scale: '0-9', takenOn: '2025-05-01' }],
});
const simLaaPass = simulateScheme('lpdp-australia-awards', {
  tests: [{ test: 'IELTS', score: '6.5', scale: '0-9', lowestBand: '6.0', takenOn: '2025-05-01' }],
});
if (simLaaLowBand.get('lpdp-aa-test')?.status !== 'not_met') {
  fail(`SIM-6c (G-LAA-1): LPDP-AA IELTS 6.5 with lowestBand 5.5 expected not_met, got ${simLaaLowBand.get('lpdp-aa-test')?.status}`);
}
if (simLaaNoBand.get('lpdp-aa-test')?.status !== 'unknown' || simLaaNoBand.get('lpdp-aa-test')?.reasonCode !== 'INPUT_MISSING') {
  fail(`SIM-6d (G-LAA-2): LPDP-AA IELTS 6.5 with absent lowestBand expected unknown/INPUT_MISSING, got ${simLaaNoBand.get('lpdp-aa-test')?.status}/${simLaaNoBand.get('lpdp-aa-test')?.reasonCode}`);
}
if (simLaaPass.get('lpdp-aa-test')?.status !== 'met') {
  fail(`SIM-6e: LPDP-AA IELTS 6.5 with lowestBand 6.0 expected met, got ${simLaaPass.get('lpdp-aa-test')?.status}`);
}

// --- Report ---
if (errors.length > 0) {
  console.error(`VALIDATION FAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  [FAIL] ${e}`);
  process.exit(1);
}

const ruleConfCounts = { high: 0, medium: 0 };
for (const r of data.rules) ruleConfCounts[r.confidence]++;

console.log('PASS: data/research/schemes.json validated cleanly against spec §0.3–§0.6, §0.12–§0.14.');
console.log(`  dataVersion:       ${data.dataVersion} (asOf ${data.asOf})`);
console.log(`  providers:         ${data.providers.length}`);
console.log(`  sources:           ${data.sources.length}`);
console.log(`  schemes:           ${data.schemes.length} total (${shippedSchemes.length} shipped, ${heldSchemes.length} held: ${heldSchemes.map((s) => s.id).join(', ')})`);
console.log(`  shipped status:    open=${shippedConditionCounts.open}, closed=${shippedConditionCounts.closed}, expected=${shippedConditionCounts.expected}, unconfirmed=${shippedConditionCounts.unconfirmed}`);
console.log(`  cycles:            ${data.cycles.length} (G-CYC-1..G-CYC-7 + 4 date-only closeEndOfMinute verified)`);
console.log(`  rules:             ${data.rules.length} across ${Object.keys(EXPECTED_RULE_COUNTS).length} Tier A/B schemes (0 for Tier C/held)`);
console.log(`  rules per scheme:  ${Object.entries(EXPECTED_RULE_COUNTS).map(([id, n]) => `${id}=${n}`).join(', ')}`);
console.log(`  rule confidence:   high=${ruleConfCounts.high}, medium=${ruleConfCounts.medium} (all high backed by raw/rendered sources)`);
console.log(`  rule types used:   ${ruleTypesSeen.size}/13`);
console.log(`  verified-by-human: ${verifiedByPersonCount}/${data.rules.length} (mode: ${ALLOW_VERIFIED ? 'allow-verified' : 'seed-unverified'})`);
console.log(`  declared severity: blocker=${declaredSeverityCounts.blocker}, required=${declaredSeverityCounts.required}, advisory=${declaredSeverityCounts.advisory}`);
console.log(`  effective severity (§0.5 cap): blocker=${effectiveSeverityCounts.blocker}, required=${effectiveSeverityCounts.required}, advisory=${effectiveSeverityCounts.advisory}`);
console.log('  strict §0.12 keys: 0 unknown keys | D-7 forbidden words: 0 | D-9 gapActions: all valid (0 not_met)');
console.log('  simulations:       SIM-1..SIM-6 passed (G-SUM-6, G-NOTENC-1/2 + waiver precedence, LPDP STEM notEncoded, AAS PhD, DAAD plannedSubmission, MEXT ordinal, LPDP-AA minComponent)');
