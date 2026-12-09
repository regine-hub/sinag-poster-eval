# SINAG 2026 Poster Evaluation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offline, installable poster-scoring app for SINAG 2026 with separate Track 1/Track 2 evaluation and tabulation.

**Architecture:** Static PWA in `www/` (vanilla ES modules). Pure scoring/codec logic in small modules tested with `node --test`. Capacitor wraps `www/` into an Android APK; GitHub Actions builds the APK and deploys `www/` to Pages.

**Tech Stack:** HTML/CSS/JS, node:test, vendored jsQR (scan) and qrcode-generator (render), Capacitor 6, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-09-sinag-poster-eval-design.md`

## Global Constraints
- Weights: content 25, innovation 20, design 20, clarity 15, presentation 20. Ratings integers 1–5.
- weighted = (rating ÷ 5) × weight; total = sum; final = mean of evaluator totals; rank unrounded; display `toFixed(2)`.
- Tie-break: content → innovation → design; else flag "Tie – evaluators to deliberate".
- Track 1 = "ISDADS — Information Systems, Data Analytics, and Decision Support"; Track 2 = "ICIET — Intelligent Computing, IoT, and Emerging Technologies".
- Entry codes `T1-PO-01`…`T1-PO-11`, `T2-PO-01`…`T2-PO-11`.
- No network calls at runtime; all libs vendored.

## Review Focus
1. Importing a file from the wrong track into a track's tabulation → rejected with a message.
2. Same evaluator imported twice → replaces, not double-counts.
3. Entry with fewer than 3 evaluators or an incomplete rating set → shown "Incomplete", excluded from winner, never silently averaged.
4. Partially rated form reloaded after app closed → ratings restored.
5. Scanning a QR that isn't an entry/score code → friendly error, no crash.

---

### Task 1: Scoring core
**Files:** Create `www/js/rubric.js`, `www/js/scoring.js`; Test `tests/scoring.test.mjs`
**Interfaces — Produces:**
- `CRITERIA: {id, name, basis, weight}[]` ids `content, innovation, design, clarity, presentation`; `TIEBREAK = ['content','innovation','design']`; `TRACKS`.
- `weighted(rating, weight): number`; `evaluatorTotal(ratings): number|null` (null if any missing)
- `tabulate(entries, sheets): {code,title,evaluatorCount,complete,final,critMeans,rank,tied,status}[]` where `sheets = [{evaluator, track, scores:{[code]:{ratings}}}]`.
- [ ] Tests: `weighted(5,25)===25`, `weighted(3,15)===9`; all-5 total 100; all-1 total 20; missing rating → null; 3 evaluators mean unrounded (e.g. totals 90,85,86 → 87); tie broken by content mean; full tie → both `tied:true`, same rank; <3 evaluators → `complete:false`, `rank:null`.
- [ ] Run `node --test tests/` → fail; implement; pass; commit.

### Task 2: Score file / QR codec
**Files:** Create `www/js/codec.js`; Test `tests/codec.test.mjs`
**Produces:** `encodeSheet(sheet, {compact}) → string`, `decodeSheet(str) → sheet` (throws `Error('Not a SINAG score file')`); compact form `{v:1,k:'SPE',t,e,s:{code:[5 ints]}}`.
- [ ] Tests: round-trip full and compact; compact omits comments; garbage/other JSON throws; review-focus 1 lives in Task 4 (tabulator store).
- [ ] Implement; pass; commit.

### Task 3: Storage
**Files:** Create `www/js/store.js`, `www/js/photos.js`
**Produces:** `loadState()/saveState(state)` (localStorage key `sinag-pe-v1`), `state = {role, track, evaluator, roster:{1:[],2:[]}, scores:{[code]:{ratings,comment,coi,updated}}, imports:{1:{[evaluator]:sheet},2:{}}}`; `importSheet(state, sheet, track)` rejects wrong track, replaces same evaluator; `savePhoto(code, blob)`, `getPhoto(code)` (IndexedDB).
- [ ] Tests in `tests/store.test.mjs` for `importSheet` (wrong track throws, duplicate replaces) with a fake storage.

### Task 4: UI shell, evaluator & tabulator screens
**Files:** `www/index.html`, `www/css/app.css`, `www/js/app.js`, `www/js/views/*.js`
- Setup (role, track, name) → Evaluator list (entries with status) → Score form (COI checkbox gating ratings, 5 criteria × 1–5 buttons, live total, comment, photo, 4/4/2 timer) → Export (file download/share + QR).
- Tabulator: per-track tabs, import file / scan QR, evaluator list, ranked table with status, winner card, CSV, print.
- Roster editor + print QR stickers.
- [ ] Verify in browser (Playwright) at 390×844: full flow 3 evaluators → tabulation shows correct winner.

### Task 5: Scanner + QR rendering
**Files:** vendor `www/vendor/jsQR.js`, `www/vendor/qrcode.js`; `www/js/scanner.js` (`scanQR(): Promise<string>` using BarcodeDetector else jsQR on getUserMedia frames; manual code entry fallback).
- [ ] Entry QR payload `SINAG26:T1-PO-04` opens that form; other payloads → error toast.

### Task 6: PWA + APK + CI
**Files:** `www/manifest.webmanifest`, `www/sw.js`, icons; `package.json`, `capacitor.config.json`; `.github/workflows/build.yml` (test → deploy Pages → `npx cap add android`, add CAMERA permission, `./gradlew assembleDebug`, upload `SINAG-Poster-Eval.apk` artifact + release).
- [ ] Verify offline: load, kill network, reload works.
