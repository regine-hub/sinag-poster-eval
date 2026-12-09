import { defaultRoster, TRACKS } from './rubric.js';

const KEY = 'sinag-pe-v1';

export function emptyState() {
  return {
    role: null,            // 'evaluator' | 'tabulator'
    track: null,           // 1 | 2 (evaluator's assigned track)
    evaluator: '',
    roster: { 1: defaultRoster(1), 2: defaultRoster(2) },
    scores: {},            // code -> { ratings, comment, coi, updated }
    imports: { 1: {}, 2: {} }, // tabulator: evaluatorKey -> sheet
  };
}

const keyOf = name => name.trim().toLowerCase().replace(/\s+/g, ' ');

/** Add an evaluator sheet to a track's tabulation. Same evaluator name replaces the earlier import. */
export function importSheet(state, sheet, track) {
  if (sheet.track !== track) {
    throw new Error(`This file is for Track ${sheet.track} (${TRACKS[sheet.track].short}); you are tabulating Track ${track} (${TRACKS[track].short}).`);
  }
  state.imports[track][keyOf(sheet.evaluator)] = sheet;
  return state;
}

export function removeImport(state, track, evaluatorKey) {
  delete state.imports[track][evaluatorKey];
}

export function loadState(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return emptyState();
    return { ...emptyState(), ...JSON.parse(raw) };
  } catch {
    return emptyState();
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  storage?.setItem(KEY, JSON.stringify(state));
}

/** The current evaluator's own scores as an exportable sheet. */
export function mySheet(state) {
  return { evaluator: state.evaluator, track: state.track, scores: state.scores };
}
