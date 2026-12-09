import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeSheet, decodeSheet, encodeEntryQR, decodeEntryQR } from '../www/js/codec.js';
import { importSheet, emptyState } from '../www/js/store.js';

const sheet = {
  evaluator: 'Dr. Cruz', track: 2,
  scores: {
    'T2-PO-01': { ratings: { content: 5, innovation: 4, design: 3, clarity: 4, presentation: 5 }, comment: 'Good', coi: true },
    'T2-PO-02': { ratings: { content: 3, innovation: null, design: 3, clarity: 4, presentation: 5 }, comment: '', coi: true },
  },
};

test('full round-trip keeps comments', () => {
  const back = decodeSheet(encodeSheet(sheet));
  assert.equal(back.evaluator, 'Dr. Cruz');
  assert.equal(back.track, 2);
  assert.equal(back.scores['T2-PO-01'].comment, 'Good');
  assert.equal(back.scores['T2-PO-01'].ratings.design, 3);
});

test('compact round-trip keeps ratings, drops comments, preserves missing', () => {
  const str = encodeSheet(sheet, { compact: true });
  assert.ok(!str.includes('Good'));
  const back = decodeSheet(str);
  assert.deepEqual(back.scores['T2-PO-01'].ratings, sheet.scores['T2-PO-01'].ratings);
  assert.equal(back.scores['T2-PO-02'].ratings.innovation, null);
});

test('garbage is rejected', () => {
  assert.throws(() => decodeSheet('hello'), /Not a SINAG score file/);
  assert.throws(() => decodeSheet('{"a":1}'), /Not a SINAG score file/);
  assert.throws(() => decodeSheet(JSON.stringify({ v: 1, k: 'SPE', t: 3, e: 'x', s: {} })), /Not a SINAG score file/);
});

test('entry QR codes', () => {
  assert.equal(encodeEntryQR('T1-PO-04'), 'SINAG26:T1-PO-04');
  assert.deepEqual(decodeEntryQR('SINAG26:T1-PO-04'), { code: 'T1-PO-04', title: '' });
  assert.deepEqual(decodeEntryQR(encodeEntryQR('T2-PO-11', 'Smart Entry | QR')), { code: 'T2-PO-11', title: 'Smart Entry | QR' });
  assert.equal(decodeEntryQR('https://example.com'), null);
  assert.equal(decodeEntryQR('SINAG26:T3-PO-01'), null);
});

test('importSheet rejects wrong track and replaces same evaluator', () => {
  const st = emptyState();
  assert.throws(() => importSheet(st, sheet, 1), /Track 2.*Track 1/);
  importSheet(st, sheet, 2);
  importSheet(st, { ...sheet, scores: {} }, 2);
  assert.equal(Object.keys(st.imports[2]).length, 1);
  assert.deepEqual(st.imports[2]['name:dr cruz'].scores, {});
  importSheet(st, { ...sheet, evaluator: ' dr. cruz ' }, 2);
  assert.equal(Object.keys(st.imports[2]).length, 1);
});

test('review C1: evaluator id travels in both formats and keys imports', () => {
  const s = { ...sheet, id: 'abc123' };
  assert.equal(decodeSheet(encodeSheet(s)).id, 'abc123');
  assert.equal(decodeSheet(encodeSheet(s, { compact: true })).id, 'abc123');
  const st = emptyState();
  importSheet(st, s, 2);
  importSheet(st, { ...s, evaluator: 'Dr Cruz' }, 2);
  assert.equal(Object.keys(st.imports[2]).length, 1);
});

test('review I1: compact export omits entries without conflict-of-interest confirmation', () => {
  const s = { evaluator: 'X', track: 1, scores: {
    'T1-PO-01': { ratings: { content: 5, innovation: 5, design: 5, clarity: 5, presentation: 5 }, coi: true },
    'T1-PO-02': { ratings: { content: 5, innovation: 5, design: 5, clarity: 5, presentation: 5 }, coi: false } } };
  const back = decodeSheet(encodeSheet(s, { compact: true }));
  assert.deepEqual(Object.keys(back.scores), ['T1-PO-01']);
  assert.equal(decodeSheet(encodeSheet(s)).scores['T1-PO-02'].coi, false);
});

test('review M1/M2: malformed payloads rejected cleanly', () => {
  assert.throws(() => decodeSheet(JSON.stringify({ v: 1, k: 'SPE', t: 1, e: 'x', s: null })), /Not a SINAG score file/);
  assert.throws(() => decodeSheet(JSON.stringify({ v: 1, k: 'SPE', t: 1, e: 'x', s: { 'T2-PO-01': [5, 5, 5, 5, 5] } })), /Not a SINAG score file/);
});
