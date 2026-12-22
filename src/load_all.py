"""Builds data/headwind.db from the seed tables and the parsed DGCA CSVs, then runs QA checks.

    python src/parse_dgca.py   # PDFs -> data/clean/*.csv
    python src/load_all.py     # CSVs -> data/headwind.db (+ QA)

The database is rebuilt from scratch every time.
"""
import csv, pathlib, sqlite3, sys
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "headwind.db"
SEED = ROOT / "data" / "seed"
CLEAN = ROOT / "data" / "clean"
SQL = ROOT / "sql"
START = "2023-01-01"


def latest_month():
    """Last month any cleaned DGCA file covers, so a new report is picked up automatically."""
    found = []
    for f in ["dgca_pax_by_month.csv", "dgca_airline_month.csv", "dgca_airport_otp.csv", "dgca_industry_month.csv"]:
        if (CLEAN / f).exists():
            col = pd.read_csv(CLEAN / f, usecols=["month_date"]).month_date.dropna()
            if len(col):
                found.append(col.max())
    return max(found) if found else "2026-09-01"


END = latest_month()
LOG = []


def say(m):
    print(m)
    LOG.append(m)


def phase(month):
    if month <= "2025-09-01":
        return "before"
    if month <= "2025-11-01":
        return "build_up"
    if month <= "2026-02-01":
        return "crisis"
    return "after"


def main():
    if not (CLEAN / "dgca_industry_month.csv").exists():
        sys.exit("Run python src/parse_dgca.py first")
    if DB.exists():
        DB.unlink()
    con = sqlite3.connect(DB)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript((SQL / "headwind_schema.sql").read_text(encoding="utf-8"))

    # ---- dimensions
    months = pd.date_range(START, END, freq="MS").strftime("%Y-%m-%d").tolist()
    con.executemany("INSERT INTO dim_month VALUES (?,?,?,?,?)",
                    [(m, int(m[:4]), int(m[5:7]), int(m[:4]) + (int(m[5:7]) >= 4), phase(m)) for m in months])
    for table, file in [("dim_airline", "dim_airline.csv"), ("map_airline_alias", "map_airline_alias.csv"),
                        ("dim_airport", "dim_airport.csv"), ("dim_event", "dim_event.csv"),
                        ("fact_indigo_quarter", "indigo_quarterly.csv")]:
        df = pd.read_csv(SEED / file, dtype=str).where(lambda d: d.notna(), None)
        con.executemany(f"INSERT INTO {table} ({','.join(df.columns)}) VALUES ({','.join('?' * len(df.columns))})",
                        df.values.tolist())
        say(f"[seed] {table}: {len(df)} rows")
    alias = dict(con.execute("SELECT alias, airline_id FROM map_airline_alias"))

    def aid(name, where):
        a = alias.get(str(name).strip().lower())
        if a is None:
            sys.exit(f"Unknown airline name '{name}' in {where}: add it to data/seed/map_airline_alias.csv")
        return a

    # ---- passengers, market share, load factor: latest report covering each month wins
    pax = pd.read_csv(CLEAN / "dgca_pax_by_month.csv")
    pax["airline_id"] = [aid(n, "pax") for n in pax.airline]
    pax = pax.sort_values("source_file").groupby(["month_date", "airline_id"], as_index=False).last()
    lf = pd.read_csv(CLEAN / "dgca_load_factor_by_month.csv")
    lf["airline_id"] = [aid(n, "load factor") for n in lf.airline]
    lf = lf.sort_values("source_file").groupby(["month_date", "airline_id"], as_index=False).last()
    am = pd.read_csv(CLEAN / "dgca_airline_month.csv")
    am["airline_id"] = [aid(n, "airline month") for n in am.airline]
    base = pax[["month_date", "airline_id", "passengers_lakh", "market_share_pct", "source_file"]]
    df = base.merge(lf[["month_date", "airline_id", "load_factor_pct"]], how="outer", on=["month_date", "airline_id"]) \
             .merge(am[["month_date", "airline_id", "cancellation_rate_pct", "otp_pct", "complaints", "complaints_per_10k",
                        "source_file"]].rename(columns={"source_file": "sf2"}), how="outer", on=["month_date", "airline_id"])
    df["source_file"] = df["source_file"].fillna(df["sf2"])
    # drop airlines that did not fly that month (no passengers and no other metric)
    metric_cols = ["passengers_lakh", "load_factor_pct", "cancellation_rate_pct", "otp_pct", "complaints"]
    df = df[df[metric_cols].notna().any(axis=1)]
    df = df[df.month_date.isin(months)]
    rows = df[["month_date", "airline_id", "passengers_lakh", "market_share_pct", "load_factor_pct",
               "cancellation_rate_pct", "otp_pct", "complaints", "complaints_per_10k", "source_file"]]
    rows = rows.astype(object).where(rows.notna(), None)
    con.executemany("INSERT INTO fact_airline_month VALUES (?,?,?,?,?,?,?,?,?,?)", rows.values.tolist())
    say(f"[fact] fact_airline_month: {len(rows)} rows "
        f"({rows.month_date.nunique()} months with passengers; {am.month_date.nunique()} months with rates)")

    # ---- industry
    ind = pd.read_csv(CLEAN / "dgca_industry_month.csv")
    tot = pax.groupby("month_date", as_index=False).passengers_lakh.sum()
    ind = pd.DataFrame({"month_date": months}).merge(tot, how="left").merge(ind, how="left")
    ind = ind[ind.passengers_lakh.notna() | ind.source_file.notna()]
    cols = ["month_date", "passengers_lakh", "cancellation_rate_pct", "complaints", "complaints_per_10k",
            "denied_boarding_pax", "pax_affected_cancellations", "pax_affected_delays", "comp_denied_lakh",
            "comp_cancel_lakh", "comp_delay_lakh", "otp_airport_count_text", "source_file"]
    out = ind[cols].astype(object).where(ind[cols].notna(), None)
    con.executemany("INSERT INTO fact_industry_month VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", out.values.tolist())
    say(f"[fact] fact_industry_month: {len(out)} rows")

    # ---- airports
    ap = pd.read_csv(CLEAN / "dgca_airport_otp.csv")
    ap = ap[ap.month_date.isin(months)]
    aa = pd.read_csv(CLEAN / "dgca_airline_airport_otp.csv")
    aa = aa[aa.month_date.isin(months)]
    known = {r[0] for r in con.execute("SELECT airport_code FROM dim_airport")}
    for code in sorted((set(ap.airport_code) | set(aa.airport_code)) - known):
        con.execute("INSERT INTO dim_airport VALUES (?, ?)", (code, code))
        say(f"[warn] new airport code {code} in a DGCA report: added with its code as the city name; "
            f"add the city to data/seed/dim_airport.csv")
    con.executemany("INSERT INTO fact_airport_otp VALUES (?,?,?,?)", ap[["month_date", "airport_code", "otp_pct",
                                                                         "source_file"]].values.tolist())
    aa["airline_id"] = [aid(n, "airline x airport") for n in aa.airline]
    aa = aa.drop_duplicates(["month_date", "airline_id", "airport_code"])
    con.executemany("INSERT INTO fact_airline_airport_otp VALUES (?,?,?,?,?)",
                    aa[["month_date", "airline_id", "airport_code", "otp_pct", "source_file"]].values.tolist())
    say(f"[fact] fact_airport_otp: {len(ap)} rows | fact_airline_airport_otp: {len(aa)} rows")

    # ---- reasons
    rs = pd.read_csv(CLEAN / "dgca_reasons.csv")
    con.executemany("INSERT INTO fact_reason_month VALUES (?,?,?,?,?)",
                    rs[["month_date", "reason_type", "reason", "share_pct", "source_file"]].values.tolist())
    say(f"[fact] fact_reason_month: {len(rs)} rows")

    con.executescript((SQL / "headwind_views.sql").read_text(encoding="utf-8"))
    con.commit()
    fails = run_qa(con)
    build_audit(con)
    export(con)
    con.close()
    (ROOT / "docs" / "last_build_log.txt").write_text("\n".join(LOG), encoding="utf-8")
    print(f"\nDone. {fails} QA check(s) need attention. Database: {DB}")


QA = {
    "Q1 market shares not summing to ~100%": """SELECT month_date, ROUND(SUM(market_share_pct),1) FROM fact_airline_month
        GROUP BY month_date HAVING SUM(market_share_pct) IS NOT NULL AND ABS(SUM(market_share_pct) - 100) > 1""",
    "Q2 airline complaints do not add up to the industry total": """SELECT i.month_date, i.complaints, SUM(a.complaints)
        FROM fact_industry_month i JOIN fact_airline_month a USING (month_date)
        WHERE i.complaints IS NOT NULL GROUP BY i.month_date HAVING ABS(i.complaints - SUM(a.complaints)) > 0""",
    "Q3 reported complaints per 10k differ from complaints / passengers (>0.2 and >2%)": """SELECT month_date,
            airline_id, complaints_per_10k, ROUND(complaints / (passengers_lakh * 10.0), 2)
        FROM fact_airline_month WHERE complaints IS NOT NULL AND passengers_lakh > 0.5
          AND ABS(complaints_per_10k - complaints / (passengers_lakh * 10.0)) > 0.2
          AND ABS(complaints_per_10k - complaints / (passengers_lakh * 10.0)) > 0.02 * complaints_per_10k""",
    "Q4 industry complaints per 10k vs total complaints / total passengers (>0.05)": """SELECT month_date,
            complaints_per_10k, ROUND(complaints / (passengers_lakh * 10.0), 2) FROM fact_industry_month
        WHERE complaints IS NOT NULL AND ABS(complaints_per_10k - complaints / (passengers_lakh * 10.0)) > 0.05""",
    "Q5 reason shares not summing to ~100%": """SELECT month_date, reason_type, ROUND(SUM(share_pct),1)
        FROM fact_reason_month GROUP BY month_date, reason_type HAVING ABS(SUM(share_pct) - 100) > 1""",
    "Q6 percentages outside 0-100": """SELECT * FROM fact_airline_month WHERE otp_pct NOT BETWEEN 0 AND 100
        OR cancellation_rate_pct NOT BETWEEN 0 AND 100 OR load_factor_pct NOT BETWEEN 0 AND 100
        OR market_share_pct NOT BETWEEN 0 AND 100""",
}


def run_qa(con):
    say("\n[QA] each check should return 0 rows")
    fails = 0
    for name, sql in QA.items():
        res = con.execute(sql).fetchall()
        fails += bool(res)
        say(f"  {'ok  ' if not res else 'FAIL'}  {name}: {len(res)} rows" + (f"  e.g. {res[:4]}" if res else ""))
    have = {r[0] for r in con.execute("SELECT month_date FROM fact_industry_month WHERE source_file IS NOT NULL")}
    allm = [r[0] for r in con.execute("SELECT month_date FROM dim_month")]
    missing = [m[:7] for m in allm if m not in have]
    say(f"  info  months with their own report: {len(have)}/{len(allm)}; missing: {', '.join(missing)}")
    return fails


def build_audit(con):
    """Month-by-month data audit (sql/headwind_audit.sql) plus a cross-report revision log.
    Each DGCA report repeats every month of the year so far, so the same airline-month value is often
    printed in several reports. audit_revisions lists every case where two reports disagree."""
    con.executescript((SQL / "headwind_audit.sql").read_text(encoding="utf-8"))
    rows, repeats, values = [], 0, 0
    for f, col, label in [("dgca_pax_by_month.csv", "passengers_lakh", "passengers (lakh)"),
                          ("dgca_load_factor_by_month.csv", "load_factor_pct", "load factor (%)")]:
        d = pd.read_csv(CLEAN / f)
        for (m, a), g in d.dropna(subset=[col]).groupby(["month_date", "airline"]):
            if len(g) < 2:
                continue
            values += 1
            repeats += len(g) - 1
            if g[col].max() - g[col].min() > 0.001:
                g = g.sort_values("source_file")
                rows.append((m, a, label, g[col].iloc[0], g.source_file.iloc[0], g[col].iloc[-1], g.source_file.iloc[-1]))
    con.execute("DROP TABLE IF EXISTS audit_revisions")
    con.execute("""CREATE TABLE audit_revisions (month_date TEXT, airline TEXT, measure TEXT,
                   first_value REAL, first_report TEXT, latest_value REAL, latest_report TEXT)""")
    con.executemany("INSERT INTO audit_revisions VALUES (?,?,?,?,?,?,?)", rows)
    con.execute("DROP TABLE IF EXISTS audit_meta")
    con.execute("CREATE TABLE audit_meta (key TEXT PRIMARY KEY, value)")
    con.executemany("INSERT INTO audit_meta VALUES (?,?)", [("repeated_values", values), ("repeat_readings", repeats),
                                                            ("revisions", len(rows))])
    con.commit()
    say("\n[audit] data_audit by coverage:")
    for cov, n, run, ok, _ in con.execute("SELECT * FROM v_audit_summary"):
        say(f"  {cov}: {n} months, checks passed {ok}/{run}")
    say(f"  repeated values across reports: {values} ({repeats} extra readings), revisions: {len(rows)}")
    for r in rows:
        say(f"    revision: {r[0][:7]} {r[1]} {r[2]} {r[3]} ({r[4]}) -> {r[5]} ({r[6]}); the latest report is used")


def export(con):
    """Clean tables as CSV (one per table/view) for anyone who wants the data without SQLite."""
    out = ROOT / "data" / "export"
    out.mkdir(parents=True, exist_ok=True)
    for t in ["dim_month", "dim_airline", "dim_airport", "dim_event", "fact_industry_month", "fact_airline_month",
              "fact_airport_otp", "fact_airline_airport_otp", "fact_reason_month", "v_group_month",
              "data_audit", "audit_revisions", "fact_indigo_quarter", "v_market_concentration", "v_share_shift", "v_control_chart"]:
        pd.read_sql(f"SELECT * FROM {t}", con).to_csv(out / f"{t}.csv", index=False)


if __name__ == "__main__":
    main()
