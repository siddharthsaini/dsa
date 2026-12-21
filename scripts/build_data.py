#!/usr/bin/env python3
"""Build compact data.js for the Company-wise Problems web interface.

Reads all company-wise CSV files from a clone of
https://github.com/liquidslr/leetcode-company-wise-problems
and enriches each problem with metadata (frontend question ID, paid_only flag,
category, solution path, and optional contest rating) from doocs/leetcode JSONs.

Usage:
    python3 scripts/build_data.py \
        --repo /path/to/leetcode-company-wise-problems \
        --doocs-result /path/to/result.json \
        --doocs-rating /path/to/rating.json \
        --out data.js
"""

import argparse
import collections
import csv
import json
import os
import subprocess
from typing import Dict, List, Optional, Tuple

WINDOW_FILES = [
    ("30d", "1. Thirty Days.csv"),
    ("3m", "2. Three Months.csv"),
    ("6m", "3. Six Months.csv"),
    ("gt6m", "4. More Than Six Months.csv"),
    ("all", "5. All.csv"),
]

DIFF_TO_CODE = {"EASY": 0, "MEDIUM": 1, "HARD": 2}
DOOCS_SOL_BASE = "https://github.com/doocs/leetcode/blob/main"


def get_repo_meta(repo_dir: str) -> Tuple[str, str]:
    commit_date = ""
    commit_sha = ""
    try:
        out = subprocess.check_output(
            ["git", "-C", repo_dir, "log", "-1", "--format=%h|%cs"],
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        if "|" in out:
            commit_sha, commit_date = out.split("|", 1)
    except Exception:
        pass
    return commit_sha, commit_date


def load_doocs_metadata(path: Optional[str]) -> Dict[str, dict]:
    if not path or not os.path.isfile(path):
        return {}
    with open(path, encoding="utf-8") as fp:
        raw = json.load(fp)
    by_slug = {}
    for item in raw:
        slug = item.get("question_title_slug")
        if not slug:
            continue
        fid_raw = str(item.get("frontend_question_id") or "").strip()
        fid: Optional[int] = None
        if fid_raw.isdigit():
            fid = int(fid_raw)
        rel_en = item.get("relative_path_en") or ""
        by_slug[slug] = {
            "id": fid,
            "id_str": fid_raw.lstrip("0") or fid_raw,
            "paid": bool(item.get("paid_only", False)),
            "cat": item.get("category") or "Algorithms",
            "sol": rel_en if rel_en.startswith("/") else "",
        }
    return by_slug


def load_ratings(path: Optional[str]) -> Dict[str, dict]:
    if not path or not os.path.isfile(path):
        return {}
    with open(path, encoding="utf-8") as fp:
        raw = json.load(fp)
    by_slug = {}
    for item in raw:
        slug = item.get("TitleSlug")
        if not slug:
            continue
        rating_val = item.get("Rating")
        if rating_val is None:
            continue
        by_slug[slug] = {
            "r": round(float(rating_val)),
            "c": item.get("ContestID_en") or "",
            "q": item.get("ProblemIndex") or "",
        }
    return by_slug


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", required=True, help="Path to cloned leetcode-company-wise-problems")
    parser.add_argument("--doocs-result", default=None, help="Path to doocs/leetcode solution/result.json")
    parser.add_argument("--doocs-rating", default=None, help="Path to doocs/leetcode solution/rating.json")
    parser.add_argument("--out", default="data.js", help="Output JS file path")
    args = parser.parse_args()

    repo_dir = os.path.abspath(args.repo)
    doocs_meta = load_doocs_metadata(args.doocs_result)
    ratings_meta = load_ratings(args.doocs_rating)
    commit_sha, commit_date = get_repo_meta(repo_dir)

    companies = sorted(
        d for d in os.listdir(repo_dir)
        if os.path.isdir(os.path.join(repo_dir, d)) and not d.startswith(".")
    )
    company_to_idx = {name: i for i, name in enumerate(companies)}

    problems_map: Dict[str, dict] = {}
    # pair_freqs[slug][company_idx] = [f_all, f_30d, f_3m, f_6m, f_gt6m]
    pair_freqs: Dict[str, Dict[int, List[float]]] = collections.defaultdict(dict)
    win_idx = {"all": 0, "30d": 1, "3m": 2, "6m": 3, "gt6m": 4}
    company_win_counts = [[0, 0, 0, 0, 0] for _ in companies]
    company_paid_counts = [0 for _ in companies]
    company_seen_slugs: List[set] = [set() for _ in companies]

    for comp_name in companies:
        c_idx = company_to_idx[comp_name]
        comp_dir = os.path.join(repo_dir, comp_name)
        for win_key, filename in WINDOW_FILES:
            fpath = os.path.join(comp_dir, filename)
            if not os.path.isfile(fpath):
                continue
            wi = win_idx[win_key]
            with open(fpath, encoding="utf-8-sig", newline="") as fp:
                reader = csv.reader(fp)
                next(reader, None)  # skip header
                for row in reader:
                    if len(row) < 5:
                        continue
                    diff_raw, title, freq_raw, acc_raw, link = row[:5]
                    topics_raw = row[5] if len(row) >= 6 else ""
                    link = link.strip()
                    slug = link.rstrip("/").split("/")[-1]
                    if not slug:
                        continue

                    try:
                        freq = round(float(freq_raw), 1)
                    except ValueError:
                        freq = 0.0

                    # Note: liquidslr CSVs store acceptance rate scaled down by 1e4
                    # (e.g. Two Sum = 0.00582506 -> 58.25%).
                    try:
                        acc_raw_f = float(acc_raw)
                        acc_pct = acc_raw_f * 10000.0 if acc_raw_f <= 0.01 else acc_raw_f * 100.0
                        acc_pct = round(min(100.0, max(0.0, acc_pct)), 1)
                    except ValueError:
                        acc_pct = 0.0

                    diff_code = DIFF_TO_CODE.get(diff_raw.strip().upper(), 1)
                    tags = [t.strip() for t in topics_raw.split(",") if t.strip()]

                    if slug not in problems_map:
                        problems_map[slug] = {
                            "s": slug,
                            "t": title.strip(),
                            "d": diff_code,
                            "a": acc_pct,
                            "tags": tags,
                        }
                    elif tags and not problems_map[slug]["tags"]:
                        problems_map[slug]["tags"] = tags

                    if c_idx not in pair_freqs[slug]:
                        pair_freqs[slug][c_idx] = [0.0, 0.0, 0.0, 0.0, 0.0]
                    if freq > pair_freqs[slug][c_idx][wi]:
                        pair_freqs[slug][c_idx][wi] = freq

                    company_win_counts[c_idx][wi] += 1
                    company_seen_slugs[c_idx].add(slug)

    # Canonical lists for topics and categories
    topic_counter = collections.Counter()
    for p in problems_map.values():
        for tag in p["tags"]:
            topic_counter[tag] += 1
    topics = sorted(topic_counter.keys())
    topic_to_idx = {t: i for i, t in enumerate(topics)}

    cat_set = set()
    for slug in problems_map:
        meta = doocs_meta.get(slug)
        cat_set.add(meta["cat"] if meta else "Algorithms")
    categories = sorted(cat_set, key=lambda x: (0 if x == "Algorithms" else 1, x.lower()))
    cat_to_idx = {c: i for i, c in enumerate(categories)}

    # Build compact problem records sorted by frontend question ID (fallback title)
    def sort_key(slug: str):
        meta = doocs_meta.get(slug)
        fid = meta["id"] if meta and meta["id"] is not None else 999999
        return (fid, problems_map[slug]["t"].lower())

    sorted_slugs = sorted(problems_map.keys(), key=sort_key)

    problems_out = []
    matched_doocs = 0
    matched_paid = 0
    matched_ratings = 0

    for slug in sorted_slugs:
        p = problems_map[slug]
        meta = doocs_meta.get(slug)
        if meta:
            matched_doocs += 1
        paid = 1 if (meta and meta["paid"]) else 0
        if paid:
            matched_paid += 1
        fid = meta["id"] if (meta and meta["id"] is not None) else 0
        cat_idx = cat_to_idx[meta["cat"] if meta else "Algorithms"]
        sol_path = meta["sol"] if meta else ""

        r_info = ratings_meta.get(slug)
        rating = r_info["r"] if r_info else 0
        contest = f'{r_info["c"]} {r_info["q"]}'.strip() if r_info else ""
        if r_info:
            matched_ratings += 1

        # Compact company entries: [cIdx, all, 30d, 3m, 6m, gt6m]
        # Trim trailing zeros to save space while preserving positions
        comp_entries = []
        peak = [0.0, 0.0, 0.0, 0.0, 0.0]
        for c_idx, vals in pair_freqs[slug].items():
            if paid:
                company_paid_counts[c_idx] += 1
            for i in range(5):
                if vals[i] > peak[i]:
                    peak[i] = vals[i]
            entry = [c_idx] + [int(v) if v == int(v) else v for v in vals]
            while len(entry) > 2 and entry[-1] == 0:
                entry.pop()
            comp_entries.append(entry)
        # Sort by all-time freq desc, then peak recent freq desc, then company name
        comp_entries.sort(key=lambda e: (-e[1], -(max(e[2:]) if len(e) > 2 else 0), companies[e[0]].lower()))

        tag_indices = [topic_to_idx[t] for t in p["tags"]]

        rec = [
            fid,                 # 0: frontend question ID (0 if unknown)
            slug,                # 1: slug (problem path)
            p["t"],              # 2: title
            p["d"],              # 3: difficulty (0=Easy, 1=Medium, 2=Hard)
            p["a"],              # 4: acceptance % (0-100)
            paid,                # 5: paid_only (1=Premium locked, 0=Free)
            cat_idx,             # 6: category index
            tag_indices,         # 7: array of topic indices
            comp_entries,        # 8: array of [companyIdx, all, 30d, 3m, 6m, gt6m]
            rating,              # 9: contest Elo rating (0 if unrated)
            contest,             # 10: contest label ("" if unrated)
            sol_path,            # 11: doocs/leetcode relative solution path ("" if none)
        ]
        problems_out.append(rec)

    companies_out = []
    for i, name in enumerate(companies):
        wc = company_win_counts[i]
        # [name, uniqueTotal, allRows, 30dRows, 3mRows, 6mRows, gt6mRows, paidUnique]
        companies_out.append([
            name,
            len(company_seen_slugs[i]),
            wc[0], wc[1], wc[2], wc[3], wc[4],
            company_paid_counts[i],
        ])

    payload = {
        "meta": {
            "sourceRepo": "https://github.com/liquidslr/leetcode-company-wise-problems",
            "commit": commit_sha,
            "updated": commit_date,
            "doocsSolBase": DOOCS_SOL_BASE,
            "totalProblems": len(problems_out),
            "paidOnlyCount": matched_paid,
            "freeCount": len(problems_out) - matched_paid,
            "totalCompanies": len(companies_out),
            "totalTopics": len(topics),
            "matchedMetadata": matched_doocs,
            "ratedCount": matched_ratings,
            "windows": [
                {"key": "all", "label": "All Time"},
                {"key": "30d", "label": "30 Days"},
                {"key": "3m", "label": "3 Months"},
                {"key": "6m", "label": "6 Months"},
                {"key": "gt6m", "label": "> 6 Months"},
            ],
            "schema": ["id", "slug", "title", "diff", "acc", "paid", "cat", "tags", "companies", "rating", "contest", "sol"],
        },
        "categories": categories,
        "topics": topics,
        "companies": companies_out,
        "problems": problems_out,
    }

    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as fp:
        fp.write("/* Auto-generated by scripts/build_data.py — do not edit by hand. */\n")
        fp.write("window.LC_DATA = ")
        json.dump(payload, fp, ensure_ascii=False, separators=(",", ":"))
        fp.write(";\n")

    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"Wrote {out_path} ({size_kb:.1f} KB)")
    print(f"Problems: {len(problems_out)} | Paid-only: {matched_paid} | Free: {len(problems_out) - matched_paid}")
    print(f"Companies: {len(companies_out)} | Topics: {len(topics)} | Categories: {categories}")
    print(f"Metadata matched: {matched_doocs}/{len(problems_out)} | Contest ratings: {matched_ratings}")
    print(f"Source commit: {commit_sha} ({commit_date})")


if __name__ == "__main__":
    main()
