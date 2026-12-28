#!/usr/bin/env python3
"""
Generate a concise Markdown weekly health & continuous-improvement report covering:
- Dataset integrity & payload sizes
- Newly entered companies over the past 7 days
- High-market-cap non-curated matches to review for curation or exclusion
- Missing founder portraits / fundamentals
- Frontend bundle size budget
"""

from __future__ import annotations

import gzip
import json
import sys
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "scripts"))

import audit_data  # noqa: E402
import fetch_data  # noqa: E402

DATA_PATH = ROOT_DIR / "public" / "data" / "wealth-index.json"
HISTORY_PATH = ROOT_DIR / "public" / "data" / "history.json"
DIST_ASSETS = ROOT_DIR / "dist" / "assets"


def build_report() -> str:
    errors, warnings = audit_data.audit_dataset()
    payload: dict[str, Any] = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    summary = payload.get("summary") or {}
    people = payload.get("people") or []
    hist: dict[str, Any] = (
        json.loads(HISTORY_PATH.read_text(encoding="utf-8")) if HISTORY_PATH.exists() else {}
    )
    days = hist.get("days") or []

    curated = set(fetch_data.CURATED_ATTRIBUTIONS.keys())
    lines: list[str] = []
    lines.append(f"## Weekly Site Health & Improvement Audit ({str(summary.get('generatedAt', ''))[:10]})")
    lines.append("")
    lines.append("### 1. Integrity & Payload Health")
    lines.append(f"- **Audit Gate:** {'PASS' if not errors else 'FAIL'} ({len(errors)} errors, {len(warnings)} warnings)")
    lines.append(
        f"- **Dataset Coverage:** {summary.get('matchedPeopleCount', 0)} matched billionaires "
        f"({summary.get('foundersCount', 0)} founders, {summary.get('buildersCount', 0)} builders) "
        f"across {summary.get('matchedCompaniesCount', 0)} unique companies"
    )
    lines.append(
        f"- **JSON Payload Sizes:** `wealth-index.json` = {DATA_PATH.stat().st_size // 1024} KB, "
        f"`history.json` = {HISTORY_PATH.stat().st_size // 1024 if HISTORY_PATH.exists() else 0} KB ({len(days)} days)"
    )

    if DIST_ASSETS.exists():
        js_files = sorted(DIST_ASSETS.glob("*.js"))
        css_files = sorted(DIST_ASSETS.glob("*.css"))
        js_gz = sum(len(gzip.compress(f.read_bytes())) for f in js_files) / 1024
        css_gz = sum(len(gzip.compress(f.read_bytes())) for f in css_files) / 1024
        largest_js = max((len(gzip.compress(f.read_bytes())) / 1024, f.name) for f in js_files) if js_files else (0.0, "")
        lines.append(
            f"- **Production Bundle (gzip):** JS total = {js_gz:.1f} KB (largest chunk `{largest_js[1]}` = {largest_js[0]:.1f} KB), CSS = {css_gz:.1f} KB"
        )

    # 2. New entrants in the last 7 days
    if len(days) >= 2:
        lookback = days[max(0, len(days) - 8)]
        latest = days[-1]
        prev_tickers = set((lookback.get("companies") or {}).keys())
        curr_tickers = set((latest.get("companies") or {}).keys())
        added = sorted(curr_tickers - prev_tickers)
        removed = sorted(prev_tickers - curr_tickers)
        lines.append("")
        lines.append(f"### 2. Weekly Index Changes ({lookback.get('date')} → {latest.get('date')})")
        delta_b = float(latest.get("totalFoundersCreatedNwB") or 0) - float(
            lookback.get("totalFoundersCreatedNwB") or 0
        )
        lines.append(f"- **7-Day Total Founder Wealth Created Delta:** {delta_b:+.1f}B")
        lines.append(f"- **New Founder Companies Added:** {', '.join(added) if added else 'None'}")
        lines.append(f"- **Removed / Rotated Out:** {', '.join(removed) if removed else 'None'}")

    # 3. High-market-cap non-curated matches to review
    uncurated: list[tuple[float, str, str, str, str, str]] = []
    for p in people:
        for a in p.get("attributions") or []:
            key = (p.get("uri", ""), a.get("ticker", ""))
            if key not in curated and float(a.get("marketCapUsd") or 0) >= 80e9:
                uncurated.append(
                    (
                        float(a.get("marketCapUsd") or 0),
                        p.get("name", ""),
                        p.get("uri", ""),
                        a.get("ticker", ""),
                        a.get("role", ""),
                        p.get("sourceLabel", ""),
                    )
                )
    uncurated.sort(key=lambda x: -x[0])

    lines.append("")
    lines.append("### 3. Non-Curated High-Cap Matches to Review (>$80B Cap)")
    if uncurated:
        for mcap, name, uri, ticker, role, src in uncurated[:15]:
            lines.append(f"- **{name}** (`{uri}`) · `{ticker}` (${mcap/1e9:.1f}B) — `{role}` (Forbes source: *{src}*)")
    else:
        lines.append("- None — all >$80B matches are explicitly curated.")

    # 4. Missing portraits among top 25 founders
    founders = [p for p in people if p.get("isFounder")]
    missing_pics = [
        f"{p['name']} (`{p['uri']}`)"
        for p in founders[:25]
        if not p.get("portraitUrl")
    ]
    lines.append("")
    lines.append("### 4. Polish & Improvement Opportunities")
    lines.append(
        f"- **Top-25 Founders Missing Portraits ({len(missing_pics)}):** "
        + (", ".join(missing_pics) if missing_pics else "None — 100% portrait coverage!")
    )
    if warnings:
        lines.append("- **Audit Warnings:**")
        for w in warnings:
            lines.append(f"  - {w}")
    if errors:
        lines.append("- **Audit Errors (Action Required):**")
        for e in errors:
            lines.append(f"  - {e}")

    return "\n".join(lines) + "\n"


def main() -> int:
    report = build_report()
    out_arg = sys.argv[1] if len(sys.argv) > 1 else None
    if out_arg:
        Path(out_arg).write_text(report, encoding="utf-8")
    else:
        print(report)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
