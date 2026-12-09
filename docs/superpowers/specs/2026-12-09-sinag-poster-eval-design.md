# SINAG 2026 Poster Evaluation App — Design

**Approved by AJ, 2026-12-09.** Source: *SINAG 2026 Proposed Guidelines and Mechanics* (Sections III, V, VII).

## Intent
Offline poster scoring for the SINAG 2026 Students' Research Colloquium (Dec 14, 2026), Track 1 (ISDADS) and Track 2 (ICIET) kept fully separate. Removes manual tallying errors in averaging, ranking and tie-breaks.

## Users
- 6 evaluators: 3 per track, each on their own phone, each assigned to one track.
- 1 tabulator who combines the three evaluators' scores per track.

## Goals
- Evaluator mode: choose track + name; conflict-of-interest confirmation per poster; rate 5 criteria 1–5; live weighted score; optional comment; autosave; export scores as file and as QR.
- Scan the entry's QR sticker to open that poster's form (Approaches: added on request).
- Optional photo of the poster saved with the judge's record (local only).
- Tabulator mode: import 3 evaluators per track (file or QR scan), warn on missing evaluators/scores, mean of totals, rank unrounded, display 2 decimals, tie-breaks, flag unresolved ties, Best Research Poster per track, CSV + printable results.
- Editable roster per track (default T1-PO-01…11, T2-PO-01…11) with title, proponents; printable QR stickers per entry.
- Installable on Android and iOS (PWA via GitHub Pages) plus Android APK (Capacitor, built by GitHub Actions).
- Works with no internet after first load.

## Non-goals
Oral presenter and Best Paper scoring; accounts; servers; AI-generated scores (rejected: guidelines require independent human rating, and 20% is presentation/Q&A).

## Rules (verbatim from guidelines)
| Criterion | Weight |
|---|---|
| Research content and accuracy | 25% |
| Innovation and research contribution | 20% |
| Visual design and organization | 20% |
| Clarity of research communication | 15% |
| Poster presentation and Q&A | 20% |

Ratings: 5 Outstanding, 4 Very Satisfactory, 3 Satisfactory, 2 Fair, 1 Needs Improvement.
Weighted criterion score = (rating ÷ 5) × weight. Evaluator total = sum. Final = mean of qualified evaluators' totals. Three valid ratings per entry; resolve missing before ranking. Rank unrounded; display 2 decimals.
Tie-break order: Research content and accuracy → Innovation and research contribution → Visual design and organization; still tied → evaluators deliberate and document.
Poster slot: 4 min explanation, 4 min Q&A, 2 min scoring (10 min).

## Approaches considered
- **A. Per-phone evaluator app + tabulator import (chosen).** Independent, simultaneous, offline; one export/import step.
- B. One shared device — rejected: no independent/simultaneous scoring.
- C. Phones without tabulation — rejected: leaves the error-prone part manual.
- Platform: PWA + Capacitor APK (chosen) over Flutter (can't build/test here; iOS native needs Mac + paid account).

## Builder's calls
Vanilla JS ES modules, no framework; localStorage for scores/roster, IndexedDB for photos; photos not exported; tie-break compares the mean of each tie-break criterion's weighted score across evaluators; QR payload compact JSON without comments (comments travel in file export).
