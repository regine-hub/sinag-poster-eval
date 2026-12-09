import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRITERIA, TIEBREAK } from '../www/js/rubric.js';
import { weighted, evaluatorTotal, tabulate } from '../www/js/scoring.js';

const r = (content, innovation, design, clarity, presentation) =>
  ({ content, innovation, design, clarity, presentation });
const sheet = (evaluator, scores) => ({ evaluator, track: 1, scores });
const entries = [{ code: 'T1-PO-01', title: 'A' }, { code: 'T1-PO-02', title: 'B' }];

test('weights match guidelines and sum to 100', () => {
  assert.deepEqual(CRITERIA.map(c => [c.id, c.weight]),
    [['content', 25], ['innovation', 20], ['design', 20], ['clarity', 15], ['presentation', 20]]);
  assert.deepEqual(TIEBREAK, ['content', 'innovation', 'design']);
});

test('weighted = rating/5 * weight', () => {
  assert.equal(weighted(5, 25), 25);
  assert.equal(weighted(3, 15), 9);
});

test('evaluatorTotal', () => {
  assert.equal(evaluatorTotal(r(5, 5, 5, 5, 5)), 100);
  assert.equal(evaluatorTotal(r(1, 1, 1, 1, 1)), 20);
  assert.equal(evaluatorTotal(r(5, 5, 5, null, 5)), null);
  assert.equal(evaluatorTotal({ content: 5 }), null);
});

test('final is unrounded mean of three totals; ranked', () => {
  const sheets = [
    sheet('E1', { 'T1-PO-01': { ratings: r(5, 4, 4, 4, 5) }, 'T1-PO-02': { ratings: r(3, 3, 3, 3, 3) } }), // 89
    sheet('E2', { 'T1-PO-01': { ratings: r(4, 4, 4, 4, 5) }, 'T1-PO-02': { ratings: r(3, 3, 3, 3, 3) } }), // 84
    sheet('E3', { 'T1-PO-01': { ratings: r(4, 4, 4, 4, 4) }, 'T1-PO-02': { ratings: r(3, 3, 3, 3, 3) } }), // 80
  ];
  const res = tabulate(entries, sheets);
  const a = res.find(x => x.code === 'T1-PO-01');
  assert.equal(a.final, (89 + 84 + 80) / 3);
  assert.equal(a.rank, 1);
  assert.equal(res.find(x => x.code === 'T1-PO-02').rank, 2);
  assert.equal(res[0].code, 'T1-PO-01');
});

test('tie broken by content mean', () => {
  const H = r(5, 3, 4, 4, 4); // 25+12+16+12+16 = 81, content 5
  const L = r(4, 4, 4, 3, 5); // 20+16+16+9+20  = 81, content 4
  assert.equal(evaluatorTotal(H), evaluatorTotal(L));
  const sheets = ['E1', 'E2', 'E3'].map(e => sheet(e, { 'T1-PO-01': { ratings: L }, 'T1-PO-02': { ratings: H } }));
  const res = tabulate(entries, sheets);
  assert.equal(res[0].code, 'T1-PO-02');
  assert.equal(res[0].rank, 1);
  assert.equal(res[1].rank, 2);
  assert.equal(res[0].tied, false);
});

test('full tie flagged with same rank', () => {
  const R = r(4, 4, 4, 4, 4);
  const sheets = ['E1', 'E2', 'E3'].map(e => sheet(e, { 'T1-PO-01': { ratings: R }, 'T1-PO-02': { ratings: R } }));
  const res = tabulate(entries, sheets);
  assert.equal(res[0].rank, 1);
  assert.equal(res[1].rank, 1);
  assert.ok(res.every(x => x.tied));
});

test('fewer than 3 complete evaluators -> incomplete, unranked, listed last', () => {
  const R = r(5, 5, 5, 5, 5);
  const sheets = [
    sheet('E1', { 'T1-PO-01': { ratings: R }, 'T1-PO-02': { ratings: r(2, 2, 2, 2, 2) } }),
    sheet('E2', { 'T1-PO-01': { ratings: R }, 'T1-PO-02': { ratings: r(2, 2, 2, 2, 2) } }),
    sheet('E3', { 'T1-PO-01': { ratings: { ...R, clarity: null } }, 'T1-PO-02': { ratings: r(2, 2, 2, 2, 2) } }),
  ];
  const res = tabulate(entries, sheets);
  const a = res.find(x => x.code === 'T1-PO-01');
  assert.equal(a.complete, false);
  assert.equal(a.rank, null);
  assert.equal(a.evaluatorCount, 2);
  assert.equal(res[res.length - 1].code, 'T1-PO-01');
  assert.equal(res.find(x => x.code === 'T1-PO-02').rank, 1);
});

test('review C1: more than 3 sheets scoring an entry is not complete (duplicate judge)', () => {
  const R = r(4, 4, 4, 4, 4);
  const sheets = ['E1', 'E2', 'E3', 'E1-dup'].map(e => sheet(e, { 'T1-PO-01': { ratings: R }, 'T1-PO-02': { ratings: R } }));
  const res = tabulate(entries, sheets);
  assert.ok(res.every(x => !x.complete && x.rank === null));
  assert.match(res[0].status, /Too many/);
});

test('review I1: conflict-of-interest scores are excluded', () => {
  const R = r(5, 5, 5, 5, 5);
  const sheets = [
    sheet('E1', { 'T1-PO-01': { ratings: R, coi: false } }),
    sheet('E2', { 'T1-PO-01': { ratings: R, coi: true } }),
    sheet('E3', { 'T1-PO-01': { ratings: R } }),
    sheet('Alt', { 'T1-PO-01': { ratings: r(3, 3, 3, 3, 3), coi: true } }),
  ];
  const res = tabulate(entries, sheets);
  const a = res.find(x => x.code === 'T1-PO-01');
  assert.equal(a.evaluatorCount, 3);
  assert.equal(a.final, (100 + 100 + 60) / 3);
});

test('review M3: withdrawn entries are left out', () => {
  const res = tabulate([...entries, { code: 'T1-PO-03', title: 'W', withdrawn: true }], []);
  assert.ok(!res.some(x => x.code === 'T1-PO-03'));
});
