import { CRITERIA } from './rubric.js';

const KIND = 'SPE'; // SINAG Poster Evaluation
const ENTRY_PREFIX = 'SINAG26:';
const BAD = () => new Error('Not a SINAG score file');

/** Encode an evaluator sheet. compact=true is for QR (no comments, ratings as arrays, 0 = missing). */
export function encodeSheet(sheet, { compact = false } = {}) {
  const s = {};
  for (const [code, v] of Object.entries(sheet.scores || {})) {
    if (compact && !v.coi) continue; // unconfirmed / conflicted entries are never sent by QR
    const arr = CRITERIA.map(c => v.ratings?.[c.id] ?? 0);
    s[code] = compact ? arr : { r: arr, c: v.comment || '', coi: !!v.coi };
  }
  return JSON.stringify({ v: 1, k: KIND, t: sheet.track, e: sheet.evaluator, ...(sheet.id ? { i: sheet.id } : {}), s, ...(compact ? {} : { at: new Date().toISOString() }) });
}

export function decodeSheet(str) {
  let o;
  try { o = JSON.parse(str); } catch { throw BAD(); }
  if (!o || o.k !== KIND || o.v !== 1 || ![1, 2].includes(o.t) || typeof o.e !== 'string' || !o.e.trim() || !o.s || typeof o.s !== 'object' || Array.isArray(o.s)) throw BAD();
  const scores = {};
  for (const [code, v] of Object.entries(o.s)) {
    if (!/^T[12]-PO-\d{2}$/.test(code) || code[1] !== String(o.t)) throw BAD();
    const arr = Array.isArray(v) ? v : v?.r;
    if (!Array.isArray(arr) || arr.length !== CRITERIA.length) throw BAD();
    const ratings = {};
    CRITERIA.forEach((c, i) => {
      const n = arr[i];
      ratings[c.id] = Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
    });
    scores[code] = { ratings, comment: Array.isArray(v) ? '' : (v.c || ''), coi: Array.isArray(v) ? true : !!v.coi };
  }
  return { evaluator: o.e.trim(), id: typeof o.i === 'string' ? o.i : null, track: o.t, scores, exportedAt: o.at || null };
}

/** Entry sticker payload: "SINAG26:T1-PO-04|Poster title". Title is optional. */
export const encodeEntryQR = (code, title = '') => ENTRY_PREFIX + code + (title ? '|' + title : '');
export function decodeEntryQR(text) {
  const t = String(text || '').trim();
  if (!t.startsWith(ENTRY_PREFIX)) return null;
  const body = t.slice(ENTRY_PREFIX.length);
  const bar = body.indexOf('|');
  const code = bar < 0 ? body : body.slice(0, bar);
  if (!/^T[12]-PO-\d{2}$/.test(code)) return null;
  return { code, title: bar < 0 ? '' : body.slice(bar + 1).trim() };
}
