#!/usr/bin/env python3
"""
Backfill public/data/history.json from git commit history of public/data/wealth-index.json.
Deduplicates to the latest snapshot per UTC date (YYYY-MM-DD) and computes daily aggregate
and per-company founding-team market cap, net worth kept, and direct equity kept.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
HISTORY_PATH = ROOT_DIR / "public" / "data" / "history.json"


def summarize_snapshot(payload: dict[str, Any]) -> dict[str, Any]:
    """Extract compact daily aggregate and per-company founder team totals from a wealth-index snapshot."""
    date_str = str(payload.get("summary", {}).get("generatedAt", ""))[:10]
    people = payload.get("people", [])
    founders = [p for p in people if p.get("isFounder")]

    company_mcap: dict[str, float] = {}
    company_nw: dict[str, float] = {}
    company_eq: dict[str, float] = {}
    seen_founder_nw: set[str] = set()
    total_founder_nw_all = 0.0
    total_founder_eq_all = 0.0

    for p in founders:
        uri = p.get("uri", "")
        nw = float(p.get("forbesNetWorthUsd") or 0.0)
        eq = float(p.get("totalPersonalStakeUsd") or 0.0)
        if uri and uri not in seen_founder_nw:
            seen_founder_nw.add(uri)
            total_founder_nw_all += nw
            total_founder_eq_all += eq

        atts = p.get("attributions") or []
        for a in atts:
            t = a.get("ticker")
            if not t:
                continue
            mcap = float(a.get("marketCapUsd") or 0.0)
            stake = float(a.get("personalStakeUsd") or 0.0)
            # Normalize IBKR historical Up-C float consistently with current pipeline
            if uri == "thomas-peterffy" and t == "IBKR" and eq > mcap:
                mcap = mcap + eq
            company_mcap[t] = max(company_mcap.get(t, 0.0), mcap)
            # Split multi-ticker founder's NW proportionally by market cap if needed
            weight = (mcap / sum(float(x.get("marketCapUsd") or 0) for x in atts)) if len(atts) > 1 and sum(float(x.get("marketCapUsd") or 0) for x in atts) > 0 else 1.0
            company_nw[t] = company_nw.get(t, 0.0) + nw * weight
            company_eq[t] = company_eq.get(t, 0.0) + stake

    total_mcap = sum(company_mcap.values())
    kept_nw = min(total_founder_nw_all, total_mcap)
    kept_eq = min(total_founder_eq_all, total_mcap)

    companies_compact = {
        t: {
            "mcapB": round(company_mcap[t] / 1e9, 2),
            "nwB": round(company_nw.get(t, 0.0) / 1e9, 2),
            "eqB": round(company_eq.get(t, 0.0) / 1e9, 2),
        }
        for t in sorted(company_mcap.keys())
    }

    return {
        "date": date_str,
        "foundersCount": len(founders),
        "matchedCompaniesCount": int(payload.get("summary", {}).get("matchedCompaniesCount") or len(company_mcap)),
        "totalFoundersMarketCapB": round(total_mcap / 1e9, 2),
        "totalFoundersCreatedNwB": round(max(0.0, total_mcap - kept_nw) / 1e9, 2),
        "totalFoundersCreatedEqB": round(max(0.0, total_mcap - kept_eq) / 1e9, 2),
        "companies": companies_compact,
    }


def main() -> int:
    res = subprocess.run(
        ["git", "log", "--reverse", "--format=%H", "--", "public/data/wealth-index.json"],
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        check=True,
    )
    commits = [line.strip() for line in res.stdout.splitlines() if line.strip()]
    days_by_date: dict[str, dict[str, Any]] = {}

    for sha in commits:
        blob = subprocess.run(
            ["git", "show", f"{sha}:public/data/wealth-index.json"],
            cwd=ROOT_DIR,
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
        if blob.returncode != 0 or not blob.stdout.strip():
            continue
        payload = json.loads(blob.stdout)
        day_entry = summarize_snapshot(payload)
        if day_entry["date"]:
            days_by_date[day_entry["date"]] = day_entry

    # Also include current working-tree wealth-index.json if newer/modified
    current_path = ROOT_DIR / "public" / "data" / "wealth-index.json"
    if current_path.exists():
        current_payload = json.loads(current_path.read_text(encoding="utf-8"))
        cur_entry = summarize_snapshot(current_payload)
        if cur_entry["date"]:
            days_by_date[cur_entry["date"]] = cur_entry

    sorted_dates = sorted(days_by_date.keys())
    days = [days_by_date[d] for d in sorted_dates]
    history_payload = {
        "generatedAt": days[-1]["date"] if days else None,
        "startDate": days[0]["date"] if days else None,
        "days": days,
    }

    HISTORY_PATH.parent.mkdir(parents=True, exist_ok=True)
    HISTORY_PATH.write_text(json.dumps(history_payload, indent=2), encoding="utf-8")
    print(f"Wrote {HISTORY_PATH} ({HISTORY_PATH.stat().st_size // 1024} KB) covering {len(days)} days: {history_payload['startDate']} -> {history_payload['generatedAt']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
