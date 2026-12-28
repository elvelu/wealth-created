#!/usr/bin/env python3
"""
Automated data-integrity, safety, and regression auditor for wealth-index.json and history.json.
Runs in CI after every daily data refresh to block corrupted scrapes, mixed-content URLs,
passive VC/investor leaks, and founder-misclassification regressions.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT_DIR / "public" / "data" / "wealth-index.json"
HISTORY_PATH = ROOT_DIR / "public" / "data" / "history.json"

# Known passive/VC investors who must never appear in active attributions for these tickers
FORBIDDEN_ATTRIBUTIONS: set[tuple[str, str]] = {
    ("jaan-tallinn", "ANT"),
    ("eric-schmidt", "ANT"),
    ("hussain-sajwani", "ANT"),
    ("michael-moritz", "GOOGL"),
    ("douglas-leone", "GOOGL"),
    ("douglas-leone", "NOW"),
    ("eduardo-vivas", "APP"),
    ("hao-tang", "APP"),
    ("ling-tang", "APP"),
    ("stewart-horejsi", "BRK.B"),
    ("catherine-phillips", "SHOP"),
    ("john-phillips", "SHOP"),
    ("sam-altman", "RDDT"),
    ("ryan-cohen", "C"),
    ("ryan-cohen", "AAPL"),
}

# Known self-made founders who must remain classified as Founder / Co-Founder if present
REQUIRED_FOUNDER_ROLES: set[tuple[str, str]] = {
    ("jeff-bezos", "AMZN"),
    ("jensen-huang", "NVDA"),
    ("bill-gates", "MSFT"),
    ("mark-zuckerberg", "META"),
    ("larry-page", "GOOGL"),
    ("sergey-brin", "GOOGL"),
    ("elon-musk", "TSLA"),
    ("dario-amodei", "ANT"),
    ("peter-gassner", "VEEV"),
    ("todd-mckinnon", "OKTA"),
}

ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def audit_dataset() -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    if not DATA_PATH.exists():
        return [f"Missing {DATA_PATH}"], warnings

    payload: dict[str, Any] = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    summary = payload.get("summary") or {}
    people = payload.get("people") or []

    # 1. Universe & completeness checks
    sp500_count = int(summary.get("sp500Count") or 0)
    ndx_count = int(summary.get("nasdaq100Count") or 0)
    forbes_scanned = int(summary.get("forbesBillionairesScanned") or 0)
    founders_count = int(summary.get("foundersCount") or 0)
    total_mcap = float(summary.get("totalUniqueMarketCapUsd") or 0.0)

    if sp500_count < 480:
        errors.append(f"S&P 500 constituent count too low: {sp500_count} (<480)")
    if ndx_count < 95:
        errors.append(f"Nasdaq-100 constituent count too low: {ndx_count} (<95)")
    if forbes_scanned < 2500:
        errors.append(f"Forbes billionaires scanned too low: {forbes_scanned} (<2500 — truncated fetch?)")
    if founders_count < 80:
        errors.append(f"Founders count too low: {founders_count} (<80)")
    if len(people) < 100:
        errors.append(f"Matched people count too low: {len(people)} (<100)")
    if total_mcap < 20e12:
        errors.append(f"Total unique matched market cap implausibly low: ${total_mcap/1e12:.2f}T")

    # 2. Per-person safety, URL, and role checks
    seen_uris: set[str] = set()
    by_uri: dict[str, dict[str, Any]] = {}
    founders_missing_emp = 0
    founders_missing_rev = 0

    for p in people:
        uri = p.get("uri") or ""
        name = p.get("name") or uri
        if not uri:
            errors.append(f"Person missing uri: {name}")
            continue
        if uri in seen_uris:
            errors.append(f"Duplicate person uri: {uri}")
        seen_uris.add(uri)
        by_uri[uri] = p

        # Portrait URL must be HTTPS if present (no mixed-content http:// or javascript:)
        img = p.get("portraitUrl")
        if img is not None:
            if not isinstance(img, str) or not img.startswith("https://"):
                errors.append(f"Unsafe or non-HTTPS portraitUrl for {name} ({uri}): {img!r}")

        atts = p.get("attributions") or []
        if not atts:
            errors.append(f"Person {uri} has zero attributions")
            continue

        for a in atts:
            t = a.get("ticker") or ""
            if (uri, t) in FORBIDDEN_ATTRIBUTIONS:
                errors.append(f"Forbidden passive/investor attribution leaked: ({uri}, {t})")
            if (a.get("marketCapUsd") or 0) <= 0:
                errors.append(f"Zero/negative marketCapUsd for ({uri}, {t})")
            if p.get("isFounder"):
                if not a.get("employees"):
                    founders_missing_emp += 1
                if not a.get("revenueUsd"):
                    founders_missing_rev += 1

        # Warn if a high-self-made person is classified as Family / Heir
        if (
            p.get("primaryRole") == "Family / Heir"
            and p.get("selfMade") is True
            and (p.get("selfMadeRank") or 0) >= 8
        ):
            warnings.append(
                f"Self-made (rank={p.get('selfMadeRank')}) classified as Family / Heir: {name} ({uri}) -> {[a['ticker'] for a in atts]}"
            )

    # 3. Verify required founders are not misclassified
    for uri, ticker in REQUIRED_FOUNDER_ROLES:
        p = by_uri.get(uri)
        if p:
            matched = [a for a in p.get("attributions", []) if a.get("ticker") == ticker]
            if not matched:
                warnings.append(f"Expected founder ({uri}, {ticker}) missing ticker {ticker}")
            elif matched[0].get("role") not in ("Founder", "Co-Founder"):
                errors.append(
                    f"Founder regression: ({uri}, {ticker}) has role={matched[0].get('role')!r}"
                )

    if founders_missing_emp > 10:
        warnings.append(f"{founders_missing_emp} founder attributions missing employee count")
    if founders_missing_rev > 10:
        warnings.append(f"{founders_missing_rev} founder attributions missing revenue")

    # 4. Validate history.json continuity & anomaly bounds
    if not HISTORY_PATH.exists():
        errors.append(f"Missing {HISTORY_PATH}")
    else:
        hist = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
        days = hist.get("days") or []
        if len(days) < 2:
            errors.append(f"history.json has too few days: {len(days)}")
        dates = [d.get("date", "") for d in days]
        for dt_str in dates:
            if not ISO_DATE_RE.match(dt_str):
                errors.append(f"Invalid date in history.json: {dt_str!r}")
        if dates != sorted(set(dates)):
            errors.append("history.json dates are not strictly sorted & unique")
        if len(days) >= 2:
            prev_val = float(days[-2].get("totalFoundersCreatedNwB") or 0.0)
            curr_val = float(days[-1].get("totalFoundersCreatedNwB") or 0.0)
            if prev_val > 0 and abs(curr_val - prev_val) / prev_val > 0.35:
                errors.append(
                    f"Abrupt >35% single-day jump in history.json: {prev_val:.1f}B -> {curr_val:.1f}B"
                )

    return errors, warnings


def main() -> int:
    errors, warnings = audit_dataset()
    print(f"=== Wealth Created Data & Safety Audit ===")
    print(f"  Errors:   {len(errors)}")
    print(f"  Warnings: {len(warnings)}")
    for w in warnings:
        print(f"  [WARN]  {w}")
    for e in errors:
        print(f"  [ERROR] {e}")
    if errors:
        print("Audit FAILED.")
        return 1
    print("Audit PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
