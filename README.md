# problemManager

A fast, static web interface to search, filter, sort, and track **company-tagged DSA problems** across hundreds of companies and topics — live at [www.siddharthsaini.com/dsa](https://www.siddharthsaini.com/dsa/).

- Problem lists & frequencies sourced from [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems).
- Problem IDs, paid-only flags, categories, community solution links, and contest ratings enriched via [doocs/leetcode](https://github.com/doocs/leetcode).

<!-- ## Screenshots

| Dark Mode | Light Mode |
| --- | --- |
| ![problemManager Dark Mode](assets/screenshot-dark.png) | ![problemManager Light Mode](assets/screenshot-light.png) | -->

| Screenshot |
| --- |
| ![problemManager screenshot](assets/screenshot.png) |

## Features

- **Access toggle**: switch between **All**, **Paid-Only (Locked)**, and **Free** problems.
- **Multi-facet filtering**:
  - Instant search across title, `#id`, slug, topic tag, company, and contest name (`/` shortcut).
  - Status (`Todo` / `Attempted` / `Solved` / `Saved`), Difficulty (`Easy` / `Medium` / `Hard`), and Category (`Algorithms`, `Database`, `JavaScript`, `pandas`, `Concurrency`, `Shell`).
  - Time Window (`All Time`, `30 Days`, `3 Months`, `6 Months`, `> 6 Months`).
  - Searchable **Companies** (`ANY` / `ALL` match), **Patterns** (34 exact tag-derived + `~` heuristic Grokking-style patterns, `ANY` / `ALL` match plus `−` exclude), and **Topics & Tags** (`ANY` / `ALL` match plus `−` exclude).
  - Numeric ranges for Frequency, Acceptance %, Min Companies, and Contest Rating.
- **5 Views**: **Table**, **Cards**, **Patterns Directory** (`Exact` vs `~ Heuristic`), **Topics Directory**, and **Companies Directory**.
- **Practice tools**: spoiler-free **Hide tags** toggle, **Random** unsolved picker, slide-over detail drawer with **company × time-window frequency matrix**, personal notes, keyboard navigation (`←`/`→`/`Esc`), and **CSV export**.
- **Full browser persistence + backup**: solved/attempted statuses, bookmarks, personal notes, **sticky filters**, sort order, view mode, page size, `Hide tags`, and theme are automatically saved in `localStorage` and included in **Export / Import Data JSON**.
- **Shareable URLs**: active filters sync to the URL hash (taking precedence over saved sticky filters when opened via a shared link).

## Automatic Daily Updates & Deployment

A GitHub Actions workflow ([.github/workflows/update-and-deploy.yml](.github/workflows/update-and-deploy.yml)) runs daily (and on manual trigger or push to `main`):
1. Pulls the latest `liquidslr/leetcode-company-wise-problems` CSVs and `doocs/leetcode` metadata JSONs (`result.json` and `rating.json`).
2. Deterministically rebuilds `data.js` via `scripts/build_data.py` with sanity checks.
3. Commits updated `data.js` back to `main` only if the data actually changed, and deploys the static site to GitHub Pages (`siddharthsaini.com/dsa`).

## Running Locally

Open `index.html` directly in any browser — no server or build step required.

To regenerate `data.js` manually:

```bash
python3 scripts/build_data.py \
  --repo /path/to/leetcode-company-wise-problems \
  --doocs-result /path/to/doocs/leetcode/solution/result.json \
  --doocs-rating /path/to/doocs/leetcode/solution/rating.json \
  --out data.js
```

## Notes

- Acceptance rates in the upstream CSVs are scaled down by `10,000` (e.g., `0.005825` → `58.3%`); `scripts/build_data.py` normalizes them automatically.
- The builder unions all 5 time-window CSVs so window-only `(problem, company)` entries absent from `5. All.csv` are preserved.
- Only metadata and outbound links are stored in `data.js` — no problem statements are bundled.
