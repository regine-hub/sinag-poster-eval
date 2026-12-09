import { CRITERIA, RATINGS, TRACKS, EVALUATORS_PER_TRACK, defaultRoster } from './rubric.js';
import { evaluatorTotal, weighted, tabulate, winners } from './scoring.js';
import { encodeSheet, decodeSheet, encodeEntryQR, decodeEntryQR } from './codec.js';
import { loadState, saveState, emptyState, importSheet, removeImport, mySheet, importKey } from './store.js';
import { savePhoto, getPhoto, deletePhoto, clearPhotos, shrink } from './photos.js';
import { scanQR, qrSVG } from './scanner.js';
import { saveText, pickTextFiles, safeName } from './files.js';

let state = loadState();
const ui = { view: state.role ? (state.role === 'evaluator' ? 'home' : 'tab') : 'welcome', code: null, tabTrack: 1, rosterTrack: state.track || 1, draftRole: 'evaluator', draftTrack: null };
const app = document.getElementById('app');
// QR scanning is turned off in the Android APK (judges tap posters in the list; tabulator imports files).
const NATIVE = !!window.Capacitor?.isNativePlatform?.();

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (n == null ? '—' : n.toFixed(2));
const persist = () => saveState(state);
const trackLabel = t => `Track ${t} · ${TRACKS[t].short}`;

function toast(msg, err = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'on' + (err ? ' err' : '');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => (t.className = ''), err ? 4200 : 2400);
}

function go(view, extra = {}) {
  Object.assign(ui, { view }, extra);
  render();
  window.scrollTo(0, 0);
}

function bar(small, title, { back = null, right = '' } = {}) {
  return `<header class="bar"><div class="bar-in">
    ${back ? `<button class="back" data-go="${back}" aria-label="Back">‹</button>` : ''}
    <div class="ttl"><small>${esc(small)}</small><b>${esc(title)}</b></div>${right}
  </div></header>`;
}

const SUN = `<svg class="sun" viewBox="0 0 100 100" aria-hidden="true"><g fill="#d99a1e">${Array.from({ length: 12 }, (_, i) => `<rect x="47" y="4" width="6" height="18" rx="3" transform="rotate(${i * 30} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="24" fill="#1d5236"/><circle cx="50" cy="50" r="15" fill="#d99a1e"/></svg>`;

// ---------- entries ----------
const roster = t => state.roster[t] || (state.roster[t] = defaultRoster(t));
const active = t => roster(t).filter(e => !e.withdrawn);
const entryOf = code => roster(Number(code[1])).find(e => e.code === code) || { code, title: '', proponents: '' };

function scoreStatus(code) {
  const s = state.scores[code];
  if (!s) return { cls: '', text: 'Not scored' };
  const total = evaluatorTotal(s.ratings);
  if (total != null) return { cls: 'done', text: fmt(total) };
  const n = CRITERIA.filter(c => s.ratings?.[c.id]).length;
  return n ? { cls: 'part', text: `${n}/5 rated` } : { cls: '', text: 'Not scored' };
}

// ---------- views ----------
function welcome() {
  const r = ui.draftRole, t = ui.draftTrack;
  return `<main class="wrap">
    <div class="hero">${SUN}<h1>SINAG 2026</h1><p><b>Research Poster Evaluation</b> · CEIT, CSU Cabadbaran</p>
      <p class="theme">Illuminating Ideas, Inspiring Innovation, and Advancing Technology Through Student Research</p></div>
    <section class="card">
      <h2>Who is using this phone?</h2>
      <div class="choice">
        <button data-role="evaluator" aria-pressed="${r === 'evaluator'}"><b>Evaluator</b><span>Score posters in your track</span></button>
        <button data-role="tabulator" aria-pressed="${r === 'tabulator'}"><b>Tabulator</b><span>Combine scores and rank</span></button>
      </div>
      ${r === 'evaluator' ? `
        <span class="label">Your assigned track</span>
        <div class="choice">
          ${[1, 2].map(n => `<button data-track="${n}" aria-pressed="${t === n}"><b>Track ${n} · ${TRACKS[n].short}</b><span>${TRACKS[n].name}</span></button>`).join('')}
        </div>
        <label class="label" for="ename">Your name</label>
        <input id="ename" type="text" autocomplete="name" placeholder="e.g. Dr. Maria Santos" value="${esc(state.evaluator)}">
        <p class="note">Your name appears on the score sheet you send to the tabulator.</p>` : ''}
      <button class="btn block" style="margin-top:16px" data-act="start">Continue</button>
    </section>
    ${/iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone ? '<div class="warnbox">On iPhone, add this app to your Home Screen first (Share → Add to Home Screen) and score from there. Scores entered in a Safari tab are kept separately.</div>' : ''}
    <p class="note" style="text-align:center">Works offline. Scores stay on this phone until you send them.</p>
  </main>`;
}

function home() {
  const t = state.track, list = active(t);
  const done = list.filter(e => evaluatorTotal(state.scores[e.code]?.ratings) != null).length;
  return `${bar(trackLabel(t), state.evaluator, { right: `<button class="icon" data-go="menu">Menu</button>` })}
  <main class="wrap">
    <section class="card">
      <div class="row" style="align-items:baseline"><h2 style="margin:0">${done} of ${list.length} posters scored</h2></div>
      <div class="progress"><i style="width:${(done / list.length) * 100}%"></i></div>
      <div class="row" style="margin-top:14px">
        ${NATIVE ? '' : '<button class="btn gold" data-act="scan-entry">Scan poster QR</button>'}
        <button class="btn ${NATIVE ? '' : 'ghost'}" data-go="export">Send scores</button>
      </div>
    </section>
    ${list.map(e => { const s = scoreStatus(e.code); return `
      <button class="entry" data-open="${e.code}">
        <span class="code">${e.code}</span>
        <span class="t"><b>${esc(e.title) || '<span style="color:#8b958f;font-weight:500">Untitled entry</span>'}</b>${e.proponents ? `<small>${esc(e.proponents)}</small>` : ''}</span>
        <span class="chip ${s.cls}">${s.text}</span>
      </button>`; }).join('')}
  </main>`;
}

function score() {
  const code = ui.code, e = entryOf(code), s = state.scores[code] || { ratings: {}, comment: '', coi: false };
  const total = evaluatorTotal(s.ratings);
  const partial = CRITERIA.reduce((a, c) => a + (s.ratings[c.id] ? weighted(s.ratings[c.id], c.weight) : 0), 0);
  return `${bar(trackLabel(Number(code[1])), code, { back: 'home' })}
  <main class="wrap">
    <section class="card poster-head">
      <div class="code">${code}</div>
      <h2>${esc(e.title) || 'Untitled entry'}</h2>
      ${e.proponents ? `<div class="note">${esc(e.proponents)}</div>` : ''}
    </section>
    <section class="card">${timerHTML()}</section>
    <section class="card">
      <div class="coi"><input id="coi" type="checkbox" ${s.coi ? 'checked' : ''}>
        <label for="coi">I did not advise, co-advise or contribute to this project.</label></div>
      ${s.coi ? '' : '<p class="note" style="margin:10px 2px 0">Confirm to start rating. If you have a conflict, tell the session chair so an alternate scores this poster.</p>'}
    </section>
    <section class="card">
      ${CRITERIA.map(c => { const v = s.ratings[c.id]; return `
        <div class="crit">
          <div class="h"><b>${c.name}</b><span class="w">${v ? fmt(weighted(v, c.weight)) : '—'} / ${c.weight}</span></div>
          <p>${c.basis}</p>
          <div class="rates" role="group" aria-label="${c.name}">
            ${[...RATINGS].reverse().map(r => `<button data-rate="${c.id}" data-v="${r.value}" aria-pressed="${v === r.value}" ${s.coi ? '' : 'disabled'}><b>${r.value}</b><span>${r.label}</span></button>`).join('')}
          </div>
        </div>`; }).join('')}
    </section>
    <section class="card">
      <h2>Comments <span class="note" style="font-weight:400">(optional)</span></h2>
      <textarea id="comment" placeholder="Strengths, suggestions…">${esc(s.comment)}</textarea>
    </section>
    <section class="card photo">
      <h2>Poster photo <span class="note" style="font-weight:400">(optional, kept on this phone)</span></h2>
      <div class="row"><button class="btn ghost" data-act="photo">Take photo</button><button class="btn danger" data-act="photo-del" hidden>Remove</button></div>
      <div id="photo-slot"></div>
    </section>
  </main>
  <div class="totalbar"><div class="totalbar-in">
    <div class="score"><small>${total != null ? 'Total score' : 'Running total'}</small><b>${fmt(total ?? partial)} <em>/ 100</em></b></div>
    <button class="btn" data-act="save-next">${total != null ? 'Save & next' : 'Save'}</button>
  </div></div>`;
}

// ---- 4/4/2 slot timer (Guidelines §III-B) ----
const PHASES = [{ name: 'Poster explanation', s: 240 }, { name: 'Question and answer', s: 240 }, { name: 'Scoring and transfer', s: 120 }];
const timer = { start: null, h: null, lastPhase: -1 };
function timerState() {
  if (!timer.start) return null;
  let el = Math.floor((Date.now() - timer.start) / 1000);
  for (let i = 0; i < PHASES.length; i++) {
    if (el < PHASES[i].s) return { i, left: PHASES[i].s - el };
    el -= PHASES[i].s;
  }
  return { i: PHASES.length, left: 0 };
}
function timerHTML() {
  const st = timerState();
  if (!st) return `<div class="timer"><div class="clock">10:00</div><div class="phase"><b>10-minute slot</b>4 min explanation · 4 min Q&amp;A · 2 min scoring</div><button class="btn ghost" data-act="timer">Start</button></div>`;
  if (st.i >= PHASES.length) return `<div class="timer alert"><div class="clock">0:00</div><div class="phase"><b>Time is up</b>Move to the next poster</div><button class="btn ghost" data-act="timer-reset">Reset</button></div>`;
  const m = Math.floor(st.left / 60), sec = String(st.left % 60).padStart(2, '0');
  return `<div class="timer ${st.left <= 60 ? 'alert' : ''}"><div class="clock">${m}:${sec}</div><div class="phase"><b>${PHASES[st.i].name}</b>Part ${st.i + 1} of 3</div><button class="btn ghost" data-act="timer-reset">Reset</button></div>`;
}
function tickTimer() {
  const st = timerState();
  if (st && st.i !== timer.lastPhase) {
    if (timer.lastPhase !== -1) navigator.vibrate?.([200, 100, 200]);
    timer.lastPhase = st.i;
  }
  const slot = document.querySelector('.timer')?.parentElement;
  if (slot && ui.view === 'score') slot.innerHTML = timerHTML();
  if (!st || st.i >= PHASES.length) { clearInterval(timer.h); timer.h = null; }
}

function exportView() {
  const t = state.track, list = active(t), sheet = mySheet(state);
  const scoredCodes = Object.keys(state.scores).filter(c => c[1] === String(t));
  const complete = list.filter(e => evaluatorTotal(state.scores[e.code]?.ratings) != null).length;
  const missing = list.filter(e => evaluatorTotal(state.scores[e.code]?.ratings) == null).map(e => e.code);
  const payload = encodeSheet({ ...sheet, scores: Object.fromEntries(scoredCodes.map(c => [c, state.scores[c]])) }, { compact: true });
  return `${bar(trackLabel(t), 'Send scores to tabulator', { back: 'home' })}
  <main class="wrap">
    ${missing.length ? `<div class="warnbox"><b>${missing.length} poster${missing.length > 1 ? 's' : ''} not fully scored:</b> ${missing.join(', ')}. You can still send now and send again later; the tabulator's copy is replaced each time.</div>` : ''}
    <section class="card">
      <h2>${NATIVE ? 'Score QR (for a tabulator using the web version)' : 'Show this to the tabulator'}</h2>
      <div class="qrbox">${scoredCodes.length ? qrSVG(payload, { ecc: 'L' }) : '<p class="note">Score at least one poster first.</p>'}</div>
      <p class="note" style="text-align:center">${esc(state.evaluator)} · ${trackLabel(t)} · ${complete}/${list.length} complete</p>
    </section>
    <section class="card">
      <h2>Or send a file</h2>
      <p class="note">Includes your comments. Send through Messenger, email or Bluetooth; the tabulator imports it.</p>
      <button class="btn block" data-act="export-file" ${scoredCodes.length ? '' : 'disabled'}>Save / share score file</button>
    </section>
  </main>`;
}

function menu() {
  return `${bar(state.role === 'evaluator' ? trackLabel(state.track) : 'Tabulator', 'Menu', { back: state.role === 'evaluator' ? 'home' : 'tab' })}
  <main class="wrap">
    <section class="card">
      <h2>Entries</h2>
      <button class="btn ghost block" data-go="roster">Edit poster titles and proponents</button>
      ${NATIVE ? '' : '<p class="note">Tip: scanning a poster\'s QR sticker fills in its title automatically.</p>'}
      ${state.role === 'tabulator' && !NATIVE ? `<button class="btn ghost block" data-go="stickers" style="margin-top:8px">Print QR stickers for posters</button>` : ''}
    </section>
    <section class="card">
      <h2>Rubric · Best Research Poster</h2>
      <table><tbody>${CRITERIA.map(c => `<tr><td>${c.name}</td><td class="num">${c.weight}%</td></tr>`).join('')}</tbody></table>
      <p class="note">Rating 1–5: ${RATINGS.map(r => `${r.value} ${r.label}`).join(', ')}. Weighted score = (rating ÷ 5) × weight. Final score = mean of the ${EVALUATORS_PER_TRACK} evaluators' totals.</p>
    </section>
    <section class="card">
      <h2>This phone</h2>
      <button class="btn ghost block" data-act="switch">Switch role or track</button>
      <button class="btn danger block" data-act="reset" style="margin-top:8px">Erase all data on this phone</button>
    </section>
  </main>`;
}

function rosterView() {
  const t = ui.rosterTrack, list = roster(t);
  const backTo = state.role === 'evaluator' ? 'home' : 'tab';
  return `${bar('Entries', 'Poster titles', { back: backTo })}
  <main class="wrap">
    ${state.role === 'tabulator' ? `<div class="tabs" role="tablist">${[1, 2].map(n => `<button role="tab" aria-selected="${t === n}" data-rtrack="${n}">${trackLabel(n)}</button>`).join('')}</div>` : ''}
    ${list.map((e, i) => `
      <section class="card">
        <div class="code" style="font-weight:800;color:var(--green)">${e.code}</div>
        <label class="label" for="ti${i}">Title</label><input id="ti${i}" type="text" data-ros="${i}" data-f="title" value="${esc(e.title)}">
        <label class="label" for="pr${i}">Proponents</label><input id="pr${i}" type="text" data-ros="${i}" data-f="proponents" value="${esc(e.proponents)}">
        <label class="coi" style="margin-top:12px;background:#f3f1ea;border-color:var(--line)"><input type="checkbox" data-wd="${i}" ${e.withdrawn ? 'checked' : ''}><span>Withdrawn / not presenting (left out of scoring and ranking)</span></label>
      </section>`).join('')}
    <div class="row noprint"><button class="btn ghost" data-act="ros-add">Add entry</button><button class="btn danger" data-act="ros-del" ${list.length <= 1 ? 'disabled' : ''}>Remove last</button></div>
    <p class="note">The roster is provisional (11 per track) until the committee releases the final list.</p>
  </main>`;
}

function stickers() {
  const t = ui.rosterTrack;
  return `${bar('Print', 'QR stickers', { back: 'menu' })}
  <main class="wrap">
    <div class="tabs noprint" role="tablist">${[1, 2].map(n => `<button role="tab" aria-selected="${t === n}" data-rtrack="${n}">${trackLabel(n)}</button>`).join('')}</div>
    <p class="note noprint">Stick one beside each poster's entry number. Judges scan it to open the right form; the title is filled in automatically.</p>
    <button class="btn block noprint" data-act="print" style="margin:8px 0 14px">Print</button>
    <div class="stickers">${roster(t).map(e => `
      <div class="sticker">${qrSVG(encodeEntryQR(e.code, e.title), { ecc: 'M' })}
        <div class="c">${e.code}</div><div class="tt">${esc(e.title)}</div><div class="tt">SINAG 2026 · ${trackLabel(t)}</div></div>`).join('')}
    </div>
  </main>`;
}

// ---------- tabulator ----------
function trackEntries(t) {
  const list = [...roster(t)];
  for (const sh of Object.values(state.imports[t])) {
    for (const code of Object.keys(sh.scores)) if (!list.some(e => e.code === code)) list.push({ code, title: '', proponents: '' });
  }
  return list.sort((a, b) => a.code.localeCompare(b.code));
}

function tab() {
  const t = ui.tabTrack, sheets = Object.values(state.imports[t]);
  const entries = trackEntries(t);
  const results = tabulate(entries, sheets);
  const win = winners(results);
  const incomplete = results.filter(r => !r.complete);
  const evalNames = sheets.map(s => s.evaluator);
  return `${bar('Tabulator', 'SINAG 2026 · Best Research Poster', { right: `<button class="icon" data-go="menu">Menu</button>` })}
  <main class="wrap">
    <div class="tabs" role="tablist">${[1, 2].map(n => `<button role="tab" aria-selected="${t === n}" data-ttrack="${n}">${trackLabel(n)}</button>`).join('')}</div>
    <section class="card">
      <h2>Evaluators · ${sheets.length} of ${EVALUATORS_PER_TRACK}</h2>
      ${sheets.length ? sheets.map(s => { const n = Object.values(s.scores).filter(v => evaluatorTotal(v.ratings) != null).length; return `
        <div class="entry" style="margin:6px 0"><span class="t"><b>${esc(s.evaluator)}</b><small>${n} poster${n === 1 ? '' : 's'} fully scored</small></span>
        <button class="chip warn" style="border:0" data-unimport="${esc(importKey(s))}">Remove</button></div>`; }).join('') : '<p class="note">No score sheets yet. Scan each evaluator’s QR or import their files.</p>'}
      ${sheets.length > EVALUATORS_PER_TRACK ? `<div class="warnbox">${sheets.length} score sheets imported; the guidelines call for ${EVALUATORS_PER_TRACK} per entry. That is fine for an alternate who scored only posters another judge had a conflict with. If a judge was imported twice (for example under a different name spelling), remove the duplicate; entries with more than ${EVALUATORS_PER_TRACK} scores are not ranked.</div>` : ''}
      <div class="row" style="margin-top:12px">${NATIVE ? '' : '<button class="btn gold" data-act="scan-sheet">Scan evaluator QR</button>'}<button class="btn ${NATIVE ? 'gold' : 'ghost'}" data-act="import-files">Import files</button></div>
    </section>
    ${winnerCard(t, win, incomplete, results, sheets.length)}
    <section class="card">
      <h2>Ranking · ${trackLabel(t)}</h2>
      <div class="tablewrap"><table class="rank">
        <thead><tr><th>Rank</th><th>Entry</th>${evalNames.map((n, i) => `<th class="num" title="${esc(n)}">E${i + 1}</th>`).join('')}<th class="num">Final</th></tr></thead>
        <tbody>${results.map(r => `<tr>
          <td><b>${r.rank ?? '—'}</b>${r.tied ? ' <span class="chip warn">tie</span>' : ''}</td>
          <td><b>${r.code}</b>${r.title ? `<br><span class="note">${esc(r.title)}</span>` : ''}${r.complete ? '' : `<br><span class="chip part">${r.status}</span>`}</td>
          ${sheets.map(s => `<td class="num">${fmt(evaluatorTotal(s.scores[r.code]?.ratings))}</td>`).join('')}
          <td class="num"><b>${fmt(r.final)}</b></td></tr>`).join('')}</tbody>
      </table></div>
      <p class="note">${evalNames.map((n, i) => `E${i + 1} = ${esc(n)}`).join(' · ')}${evalNames.length ? '. ' : ''}Ranked on unrounded scores; shown to two decimals. Ties: research content → innovation → visual design.</p>
      <div class="row noprint"><button class="btn ghost" data-act="csv" ${sheets.length ? '' : 'disabled'}>Export CSV</button><button class="btn ghost" data-act="print">Print</button></div>
    </section>
  </main>`;
}

function winnerCard(t, win, incomplete, results, nSheets) {
  if (!win.length) return '';
  if (win.length > 1) {
    return `<section class="card"><div class="warnbox" style="margin:0"><b>Tie for first place after all tie-breakers:</b> ${win.map(w => w.code).join(', ')} (${fmt(win[0].final)}). The evaluators shall deliberate and document the decision.</div></section>`;
  }
  const w = win[0], provisional = incomplete.length > 0 || nSheets < EVALUATORS_PER_TRACK;
  return `<section class="card winner">
    <small>${provisional ? 'Provisional leader' : 'Best Research Poster'} · ${trackLabel(t)}</small>
    <h2>${esc(w.title) || w.code}</h2>
    ${w.title ? `<div>${w.code}${w.proponents ? ' · ' + esc(w.proponents) : ''}</div>` : (w.proponents ? `<div>${esc(w.proponents)}</div>` : '')}
    <div class="big">${fmt(w.final)}</div>
    ${provisional ? `<div style="font-size:13px;color:#f4d58f">${incomplete.length ? `${incomplete.length} of ${results.length} entries do not have exactly ${EVALUATORS_PER_TRACK} complete scores.` : `Only ${nSheets} of ${EVALUATORS_PER_TRACK} evaluators imported.`} Resolve before announcing.</div>` : ''}
  </section>`;
}

function csvFor(t) {
  const sheets = Object.values(state.imports[t]);
  const results = tabulate(trackEntries(t), sheets);
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Rank', 'Tied', 'Entry', 'Title', 'Proponents', ...sheets.flatMap(s => [...CRITERIA.map(c => `${s.evaluator}: ${c.name} (1-5)`), `${s.evaluator}: Total`, `${s.evaluator}: Comment`]), 'Final score', 'Status'];
  const rows = results.map(r => [r.rank ?? '', r.tied ? 'yes' : '', r.code, r.title, r.proponents,
    ...sheets.flatMap(s => { const v = s.scores[r.code]; const tot = evaluatorTotal(v?.ratings); return [...CRITERIA.map(c => v?.ratings?.[c.id] ?? ''), tot == null ? '' : tot.toFixed(2), v?.comment || '']; }),
    r.final == null ? '' : r.final.toFixed(2), r.status]);
  return '﻿' + [head, ...rows].map(row => row.map(q).join(',')).join('\r\n');
}

// ---------- render & events ----------
const VIEWS = { welcome, home, score, export: exportView, menu, roster: rosterView, stickers, tab };

function render() {
  app.innerHTML = (VIEWS[ui.view] || welcome)();
  if (ui.view === 'score') loadPhoto();
  document.title = ui.view === 'score' ? `${ui.code} · SINAG Poster` : 'SINAG 2026 · Poster Evaluation';
}

async function loadPhoto() {
  const code = ui.code;
  try {
    const blob = await getPhoto(code);
    if (ui.view !== 'score' || ui.code !== code) return;
    const slot = document.getElementById('photo-slot');
    if (blob && slot) {
      const url = URL.createObjectURL(blob);
      slot.innerHTML = `<img alt="Photo of ${code}" src="${url}">`;
      document.querySelector('[data-act=photo-del]').hidden = false;
      document.querySelector('[data-act=photo]').textContent = 'Retake photo';
    }
  } catch { /* storage unavailable */ }
}

function cur() {
  return (state.scores[ui.code] ||= { ratings: {}, comment: '', coi: false, updated: null });
}

function openEntry(code) {
  if (state.role === 'evaluator' && Number(code[1]) !== state.track) {
    toast(`${code} belongs to ${trackLabel(Number(code[1]))}. You are evaluating ${trackLabel(state.track)}.`, true);
    return;
  }
  go('score', { code });
}

async function onAction(act, el) {
  switch (act) {
    case 'start': {
      if (ui.draftRole === 'tabulator') {
        state.role = 'tabulator';
        persist();
        return go('tab');
      }
      const name = document.getElementById('ename').value.trim();
      if (!ui.draftTrack) return toast('Choose your assigned track.', true);
      if (!name) return toast('Enter your name.', true);
      if (state.track && state.track !== ui.draftTrack && Object.keys(state.scores).length && !confirm('You have scores for another track on this phone. Switching keeps them but they will not be sent. Continue?')) return;
      Object.assign(state, { role: 'evaluator', track: ui.draftTrack, evaluator: name });
      state.evaluatorId ||= (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36));
      ui.rosterTrack = ui.draftTrack;
      persist();
      return go('home');
    }
    case 'scan-entry': {
      const text = await scanQR({ title: 'Scan the poster’s QR sticker', manualLabel: 'Or type entry no., e.g. T1-PO-04' });
      if (!text) return;
      const typed = /^T[12]-?PO-?\d{1,2}$/i.test(text.trim()) ? text.trim().toUpperCase().replace(/^T(\d)-?PO-?(\d+)$/, (_, a, b) => `T${a}-PO-${b.padStart(2, '0')}`) : null;
      const hit = typed ? { code: typed, title: '' } : decodeEntryQR(text);
      if (!hit) return toast('That QR code is not a SINAG 2026 poster sticker.', true);
      const list = roster(Number(hit.code[1]));
      let e = list.find(x => x.code === hit.code);
      if (!e && Number(hit.code[1]) === state.track) { e = { code: hit.code, title: '', proponents: '' }; list.push(e); list.sort((a, b) => a.code.localeCompare(b.code)); }
      if (e && hit.title && e.title !== hit.title) e.title = hit.title;
      persist();
      return openEntry(hit.code);
    }
    case 'timer':
      timer.start = Date.now(); timer.lastPhase = -1;
      clearInterval(timer.h); timer.h = setInterval(tickTimer, 1000); tickTimer();
      return;
    case 'timer-reset':
      timer.start = null; clearInterval(timer.h); timer.h = null; tickTimer();
      document.querySelector('.timer').parentElement.innerHTML = timerHTML();
      return;
    case 'save-next': {
      persist();
      const list = active(state.track);
      const done = evaluatorTotal(cur().ratings) != null;
      if (!done) { toast('Saved. Rate all five criteria to complete this poster.'); return; }
      toast(`${ui.code} saved · ${fmt(evaluatorTotal(cur().ratings))}`);
      const next = list.find(e => evaluatorTotal(state.scores[e.code]?.ratings) == null);
      timer.start = null; clearInterval(timer.h); timer.h = null;
      return next ? go('score', { code: next.code }) : go('export');
    }
    case 'photo': {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', capture: 'environment' });
      input.onchange = async () => {
        const f = input.files[0];
        if (!f) return;
        try {
          await savePhoto(ui.code, await shrink(f));
          loadPhoto();
          toast('Photo saved on this phone.');
        } catch { toast('Could not save the photo.', true); }
      };
      input.click();
      return;
    }
    case 'photo-del':
      await deletePhoto(ui.code);
      return render();
    case 'export-file': {
      const t = state.track;
      const scores = Object.fromEntries(Object.entries(state.scores).filter(([c]) => c[1] === String(t)));
      const name = `SINAG2026_T${t}_${safeName(state.evaluator)}_scores.json`;
      try {
        const r = await saveText(name, encodeSheet({ ...mySheet(state), scores }));
        if (r !== 'cancelled') toast(r === 'shared' ? 'Score file shared.' : `Saved ${name}`);
      } catch (e) { toast('Could not save the file: ' + (e?.message || e), true); }
      return;
    }
    case 'scan-sheet': {
      const text = await scanQR({ title: `Scan an evaluator’s score QR · ${trackLabel(ui.tabTrack)}`, manualLabel: 'Paste score text' });
      if (text) addSheet(text);
      return;
    }
    case 'import-files': {
      const files = await pickTextFiles();
      for (const f of files) addSheet(f.text, f.name);
      return;
    }
    case 'csv': {
      try { await saveText(`SINAG2026_Track${ui.tabTrack}_${TRACKS[ui.tabTrack].short}_poster_results.csv`, csvFor(ui.tabTrack), 'text/csv'); }
      catch (e) { toast('Could not save CSV: ' + (e?.message || e), true); }
      return;
    }
    case 'print':
      if (window.Capacitor?.isNativePlatform?.()) return toast('Printing isn’t available in the Android app. Use Export CSV, or open the web version on a laptop.', true);
      return window.print();
    case 'ros-add': {
      const list = roster(ui.rosterTrack);
      const n = list.reduce((m, e) => Math.max(m, Number(e.code.slice(-2))), 0) + 1;
      if (n > 99) return;
      list.push({ code: `T${ui.rosterTrack}-PO-${String(n).padStart(2, '0')}`, title: '', proponents: '' });
      persist();
      return render();
    }
    case 'ros-del': {
      const list = roster(ui.rosterTrack);
      const last = list[list.length - 1];
      if (state.scores[last.code] && !confirm(`${last.code} has scores on this phone. Remove it anyway?`)) return;
      list.pop();
      persist();
      return render();
    }
    case 'switch':
      ui.draftRole = state.role || 'evaluator';
      ui.draftTrack = state.track;
      return go('welcome');
    case 'reset':
      if (!confirm('Erase every score, import and photo on this phone? This cannot be undone.')) return;
      state = emptyState();
      persist();
      try { await clearPhotos(); } catch { /* ignore */ }
      Object.assign(ui, { draftRole: 'evaluator', draftTrack: null });
      return go('welcome');
  }
}

function addSheet(text, fileName = '') {
  try {
    const sheet = decodeSheet(text);
    const existed = importKey(sheet) in state.imports[ui.tabTrack];
    importSheet(state, sheet, ui.tabTrack);
    persist();
    render();
    toast(`${existed ? 'Updated' : 'Added'} ${sheet.evaluator} (${Object.keys(sheet.scores).length} posters)`);
  } catch (e) {
    toast(`${fileName ? fileName + ': ' : ''}${e.message}`, true);
  }
}

app.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el || el.disabled) return;
  const d = el.dataset;
  if (d.go) return go(d.go);
  if (d.act) return onAction(d.act, el);
  if (d.open) return openEntry(d.open);
  if (d.role) { ui.draftRole = d.role; return render(); }
  if (d.track) { ui.draftTrack = Number(d.track); state.evaluator = document.getElementById('ename')?.value ?? state.evaluator; return render(); }
  if (d.ttrack) { ui.tabTrack = Number(d.ttrack); return render(); }
  if (d.rtrack) { ui.rosterTrack = Number(d.rtrack); return render(); }
  if (d.unimport) {
    if (!confirm('Remove this evaluator’s scores from the tabulation?')) return;
    removeImport(state, ui.tabTrack, d.unimport);
    persist();
    return render();
  }
  if (d.rate) {
    const s = cur();
    if (!s.coi) return;
    const v = Number(d.v);
    s.ratings[d.rate] = s.ratings[d.rate] === v ? null : v;
    s.updated = new Date().toISOString();
    persist();
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }
});

app.addEventListener('change', e => {
  if (e.target.dataset.wd != null) { roster(ui.rosterTrack)[Number(e.target.dataset.wd)].withdrawn = e.target.checked; persist(); return; }
  if (e.target.id === 'coi') {
    const s = cur();
    if (!e.target.checked && CRITERIA.some(c => s.ratings[c.id])) {
      if (!confirm('Declaring a conflict clears your ratings for this poster, and it will not be sent to the tabulator. Continue?')) { e.target.checked = true; return; }
      s.ratings = {};
    }
    s.coi = e.target.checked;
    persist();
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }
});

app.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'comment') { cur().comment = t.value; persist(); }
  if (t.dataset.ros != null) { roster(ui.rosterTrack)[Number(t.dataset.ros)][t.dataset.f] = t.value; persist(); }
});

navigator.storage?.persist?.().catch(() => {});
if (state.role === 'evaluator' && !state.track) ui.view = 'welcome';
render();

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.Capacitor?.isNativePlatform?.()) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
