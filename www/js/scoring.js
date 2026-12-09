import { CRITERIA, TIEBREAK, EVALUATORS_PER_TRACK } from './rubric.js';

const valid = v => Number.isInteger(v) && v >= 1 && v <= 5;

/** Weighted criterion score = (rating ÷ 5) × weight. */
export function weighted(rating, weight) {
  return (rating / 5) * weight;
}

/** Sum of weighted criterion scores, or null if any rating is missing/invalid. */
export function evaluatorTotal(ratings) {
  if (!ratings) return null;
  let total = 0;
  for (const c of CRITERIA) {
    const v = ratings[c.id];
    if (!valid(v)) return null;
    total += weighted(v, c.weight);
  }
  return total;
}

/**
 * Combine evaluator sheets for one track.
 * Final = unrounded mean of complete evaluator totals; requires EVALUATORS_PER_TRACK.
 * Ties broken by mean weighted score of TIEBREAK criteria in order; remaining ties flagged.
 */
export function tabulate(entries, sheets) {
  const rows = entries.filter(e => !e.withdrawn).map(e => {
    const totals = [];
    const crit = Object.fromEntries(TIEBREAK.map(id => [id, []]));
    const evaluators = [];
    for (const s of sheets) {
      const entry = s.scores?.[e.code];
      if (entry?.coi === false) continue; // conflict of interest declared: never counted
      const ratings = entry?.ratings;
      const t = evaluatorTotal(ratings);
      if (t === null) continue;
      totals.push(t);
      evaluators.push({ evaluator: s.evaluator, total: t });
      for (const id of TIEBREAK) {
        const c = CRITERIA.find(x => x.id === id);
        crit[id].push(weighted(ratings[id], c.weight));
      }
    }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    // Exactly three valid independent ratings per entry (Guidelines §V-A).
    const complete = totals.length === EVALUATORS_PER_TRACK;
    const tooMany = totals.length > EVALUATORS_PER_TRACK;
    return {
      code: e.code,
      title: e.title || '',
      proponents: e.proponents || '',
      evaluatorCount: totals.length,
      evaluators,
      complete,
      final: totals.length ? mean(totals) : null,
      critMeans: Object.fromEntries(TIEBREAK.map(id => [id, crit[id].length ? mean(crit[id]) : null])),
      rank: null,
      tied: false,
      status: complete ? 'Complete' : tooMany ? `Too many scores (${totals.length}/${EVALUATORS_PER_TRACK}) — remove duplicate` : `${totals.length}/${EVALUATORS_PER_TRACK} scored`,
    };
  });

  const cmp = (a, b) => {
    if (b.final !== a.final) return b.final - a.final;
    for (const id of TIEBREAK) {
      if (b.critMeans[id] !== a.critMeans[id]) return b.critMeans[id] - a.critMeans[id];
    }
    return 0;
  };

  const ranked = rows.filter(r => r.complete).sort(cmp);
  ranked.forEach((r, i) => {
    const prev = ranked[i - 1];
    if (prev && cmp(prev, r) === 0) {
      r.rank = prev.rank;
      r.tied = prev.tied = true;
    } else {
      r.rank = i + 1;
    }
  });
  const incomplete = rows.filter(r => !r.complete);
  return [...ranked, ...incomplete];
}

/** Track winner(s): rank-1 complete rows. More than one means an unresolved tie. */
export function winners(results) {
  return results.filter(r => r.rank === 1);
}
