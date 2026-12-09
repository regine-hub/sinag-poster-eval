import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeSheet, decodeSheet, encodeEntryQR, decodeEntryQR } from '../www/js/codec.js';
import { importSheet, emptyState } from '../www/js/store.js';

const sheet = {
  evaluator: 'Dr. Cruz', track: 2,
  scores: {
    'T2-PO-01': { ratings: { content: 5, innovation: 4, design: 3, clarity: 4, presentation: 5 }, comment: 'Good' },
    'T2-PO-02': { ratings: { content: 3, innovation: null, design: 3, clarity: 4, presentation: 5 }, comment: '' },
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
  assert.deepEqual(st.imports[2]['dr. cruz'].scores, {});
  importSheet(st, { ...sheet, evaluator: ' dr. cruz ' }, 2);
  assert.equal(Object.keys(st.imports[2]).length, 1);
});
