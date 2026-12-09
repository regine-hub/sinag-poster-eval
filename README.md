# SINAG 2026 · Poster Evaluation App

Offline scoring for the **Best Research Poster** award at the SINAG 2026 Students' Research Colloquium (CEIT, CSU Cabadbaran, December 14, 2026). Track 1 (ISDADS) and Track 2 (ICIET) are scored and ranked separately, following the *SINAG 2026 Guidelines and Mechanics* (§III, §V).

## Install

| Phone | How |
|---|---|
| **iPhone / iPad** | Open the web link in **Safari** → Share → **Add to Home Screen**. |
| **Android** | Download `SINAG-Poster-Eval.apk` from the repo's **Releases → latest** and install it, *or* open the web link in Chrome → ⋮ → **Install app**. |

Open the app once while online; after that it works with no internet.

## Before the event (tabulator)
1. Tabulator role → **Menu → Edit poster titles** (both tracks) once the committee releases the final roster.
2. **Menu → Print QR stickers** (from a laptop browser). Stick each one beside its poster. Scanning a sticker opens that poster's form with its title filled in.

## On the day
**Evaluators (3 per track)**: choose *Evaluator*, your track and your name. At each poster, tap **Scan poster QR**, start the 10-minute timer (4 min explanation · 4 min Q&A · 2 min scoring), confirm you have no conflict of interest, rate the five criteria 1–5, then **Save & next**. When done, **Send scores** shows a QR code (or share the file).

**Tabulator**: choose *Tabulator*, pick the track tab, **Scan evaluator QR** (or **Import files**) for each of the three evaluators. Re-scanning an evaluator replaces their earlier sheet. The app ranks entries and shows the Best Research Poster; export the CSV for the records.

## Scoring rules built in
| Criterion | Weight |
|---|---|
| Research content and accuracy | 25% |
| Innovation and research contribution | 20% |
| Visual design and organization | 20% |
| Clarity of research communication | 15% |
| Poster presentation and Q&A | 20% |

Weighted score = (rating ÷ 5) × weight; evaluator total = sum; final = mean of the three evaluators' totals, ranked unrounded and shown to two decimals. Ties: research content → innovation → visual design; a remaining tie is flagged for deliberation. An entry without three complete scores is not ranked, and the winner is marked *provisional* until every entry is complete.

## Setting up hosting (once)
In the GitHub repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Then re-run the workflow. The web link is `https://<user>.github.io/sinag-poster-eval/`.

**Updates:** every APK is signed with `signing/debug.keystore`, so a newer APK installs over an older one without losing scores. Never uninstall the app on a judge's phone mid-event: that erases its scores. Have judges open the app once while online on the morning of the event to pick up the latest version.

## Development
```
npm test            # scoring, codec and store unit tests
python3 tests/e2e.py   # browser run: 3 evaluators + tabulator
npm run serve       # http://localhost:8080
```
Pushing to `main` runs the tests, publishes `www/` to GitHub Pages, and builds the APK (`.github/workflows/build.yml`).
