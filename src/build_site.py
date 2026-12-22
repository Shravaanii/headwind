"""Builds site/index.html from the database, the seed files and site/template.html + style.css + app.js.

    python src/build_site.py            # uses the saved exchange rates
    python src/build_site.py --live-fx  # also refreshes exchange rates (needs internet)

Every number on the site is computed here from data/headwind.db, so the site is always in step with the data.
"""
import base64, csv, json, pathlib, re, sqlite3, sys, urllib.request
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "headwind.db"
SEED = ROOT / "data" / "seed"
SITE = ROOT / "site"
MAIN = ["IndiGo", "Air India Group", "Akasa Air", "SpiceJet"]


def recs(df):
    out = []
    for r in df.to_dict("records"):
        out.append({k: (None if (isinstance(v, float) and pd.isna(v)) else (round(v, 3) if isinstance(v, float) else v))
                    for k, v in r.items()})
    return out


def refresh_fx(content):
    try:
        url = "https://api.frankfurter.dev/v1/latest?from=INR&to=USD,EUR,GBP,SGD,THB,JPY"
        with urllib.request.urlopen(url, timeout=20) as r:
            d = json.loads(r.read())
        rates = d["rates"]
        rates["AED"] = round(rates["USD"] * 3.6725, 6)      # AED is pegged to USD
        content["fx"]["per_inr"] = rates
        content["fx"]["date"] = d["date"]
        print(f"[fx] refreshed rates for {d['date']}")
    except Exception as e:
        print(f"[fx] refresh failed ({e}); keeping saved rates")


def forecast(ind):
    """Seasonal method: same month last year x the trend of the last 3 months vs a year earlier.
    Dec 2025 is crisis-hit, so its base adds back the passengers whose flights were cancelled.
    Range = +/- the method's average backtest error."""
    s = ind.set_index("m")["p"].dropna()
    adj = s.copy()
    if "2025-12-01" in adj and pd.notna(ind.set_index("m").loc["2025-12-01", "pc"]):
        adj["2025-12-01"] += ind.set_index("m").loc["2025-12-01", "pc"] / 1e5
    months = sorted(adj.index)

    def shift(m, k):
        y, mo = int(m[:4]), int(m[5:7]) + k
        while mo < 1: y, mo = y - 1, mo + 12
        while mo > 12: y, mo = y + 1, mo - 12
        return f"{y}-{mo:02d}-01"

    def predict(target, origin):
        last3 = [shift(origin, -i) for i in range(3)]
        prev3 = [shift(m, -12) for m in last3]
        base = shift(target, -12)
        if not all(m in adj for m in last3 + prev3 + [base]):
            return None
        return adj[base] * sum(adj[m] for m in last3) / sum(adj[m] for m in prev3)

    errs = []
    for t in months:
        for h in (1, 2, 3):
            o = shift(t, -h)
            p = predict(t, o)
            if p is not None and t != "2025-12-01":
                errs.append(abs(p - s[t]) / s[t])
    mape = sum(errs) / len(errs) if errs else 0.05
    origin = months[-1]
    out = []
    for h in (1, 2, 3):
        t = shift(origin, h)
        p = predict(t, origin)
        if p is not None:
            out.append({"m": t, "p": round(p, 1), "lo": round(p * (1 - mape), 1), "hi": round(p * (1 + mape), 1)})
    return {"points": out, "mape_pct": round(mape * 100, 1), "n_tests": len(errs)}


def indian(n):
    """1046552 -> '10,46,552' (Indian digit grouping)."""
    s = str(int(round(n)))
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    return ",".join([head] + parts + [tail]) if head else ",".join(parts + [tail])


MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def main():
    con = sqlite3.connect(DB)
    # scorecard window: the last three months that have a DGCA report (on-time numbers)
    rep = [r[0] for r in con.execute("SELECT DISTINCT month_date FROM fact_airline_month "
                                     "WHERE otp_pct IS NOT NULL ORDER BY month_date DESC LIMIT 3")]
    LATEST = (rep[-1], rep[0])
    q = lambda s: pd.read_sql(s, con)
    content = json.loads((SEED / "site_content.json").read_text(encoding="utf-8"))
    if "--live-fx" in sys.argv:
        refresh_fx(content)

    D = {"content": content}
    ind = q("""SELECT month_date m, passengers_lakh p, cancellation_rate_pct cr, complaints co, complaints_per_10k c10,
                      pax_affected_cancellations pc, pax_affected_delays pd, comp_denied_lakh cd, comp_cancel_lakh cc,
                      comp_delay_lakh cy, source_file IS NOT NULL AS rep
               FROM fact_industry_month ORDER BY m""")
    D["ind"] = recs(ind)
    g = q("""SELECT month_date, airline_group, crisis_phase, market_share_pct, otp_pct, cancellation_rate_pct,
                    complaints_per_10k, load_factor_pct, passengers_lakh, complaints FROM v_group_month ORDER BY month_date""")
    D["grp"] = recs(g.rename(columns={"month_date": "m", "airline_group": "a", "market_share_pct": "ms", "otp_pct": "otp",
                                      "cancellation_rate_pct": "cr", "complaints_per_10k": "c10", "load_factor_pct": "lf",
                                      "passengers_lakh": "p", "complaints": "co"}).drop(columns=["crisis_phase"]))
    D["board"] = recs(q(f"""SELECT airline_group a, ROUND(AVG(market_share_pct),2) ms, ROUND(AVG(otp_pct),1) otp,
            ROUND(AVG(cancellation_rate_pct),2) cr, ROUND(AVG(complaints_per_10k),2) c10, ROUND(AVG(load_factor_pct),1) lf
        FROM v_group_month WHERE month_date BETWEEN '{LATEST[0]}' AND '{LATEST[1]}' GROUP BY 1 ORDER BY ms DESC"""))
    D["airports"] = recs(q("""SELECT d.city, a.airport_code code, ROUND(AVG(otp_pct),1) otp, COUNT(*) n
        FROM fact_airport_otp a JOIN dim_airport d USING (airport_code) GROUP BY airport_code ORDER BY otp"""))
    D["bom"] = recs(q("""WITH x AS (SELECT month_date, airport_code, AVG(otp_pct) o FROM fact_airline_airport_otp
                          WHERE airport_code IN ('BLR','DEL','HYD','BOM') GROUP BY 1,2)
        SELECT month_date m, ROUND(MAX(CASE WHEN airport_code='BOM' THEN o END),1) bom,
               ROUND(AVG(CASE WHEN airport_code<>'BOM' THEN o END),1) rest FROM x GROUP BY m ORDER BY m"""))
    D["reasons"] = recs(q("""SELECT r.reason, ROUND(AVG(CASE WHEN m.crisis_phase='before' THEN share_pct END),1) b,
            ROUND(AVG(CASE WHEN month_date='2025-12-01' THEN share_pct END),1) d,
            ROUND(AVG(CASE WHEN month_date='2026-02-01' THEN share_pct END),1) f,
            ROUND(AVG(CASE WHEN m.crisis_phase='after' THEN share_pct END),1) a
        FROM fact_reason_month r JOIN dim_month m USING (month_date) WHERE reason_type='complaint'
        GROUP BY r.reason ORDER BY a DESC"""))
    D["canc"] = recs(q("""SELECT r.reason, ROUND(AVG(CASE WHEN m.crisis_phase='before' THEN share_pct END),1) b,
            ROUND(AVG(CASE WHEN month_date='2025-12-01' THEN share_pct END),1) d
        FROM fact_reason_month r JOIN dim_month m USING (month_date) WHERE reason_type='cancellation'
        GROUP BY r.reason ORDER BY d DESC"""))
    comp = q("""SELECT airline_group a,
            SUM(CASE WHEN crisis_phase='before' THEN complaints END) / (SUM(CASE WHEN crisis_phase='before' AND complaints IS NOT NULL
                THEN passengers_lakh END) * 10.0) b,
            SUM(CASE WHEN crisis_phase='after' THEN complaints END) / (SUM(CASE WHEN crisis_phase='after' AND complaints IS NOT NULL
                THEN passengers_lakh END) * 10.0) f
        FROM v_group_month WHERE airline_group IN ('IndiGo','Air India Group','Akasa Air') GROUP BY 1 ORDER BY b""")
    D["comp"] = recs(comp.round(2))
    D["checker"] = recs(q(f"""SELECT a.airline_group a, aa.airport_code code, ROUND(AVG(aa.otp_pct),1) otp
        FROM fact_airline_airport_otp aa JOIN dim_airline a USING (airline_id)
        WHERE month_date BETWEEN '{LATEST[0]}' AND '{LATEST[1]}' GROUP BY 1,2"""))
    D["fc"] = forecast(ind)
    with open(SEED / "indigo_quarterly.csv", newline="") as f:
        D["indigo"] = [{k: (v if k in ("quarter_end", "fiscal_label", "source") else float(v)) for k, v in r.items()}
                       for r in csv.DictReader(f)]
    D["events"] = recs(q("SELECT event_date, label FROM dim_event ORDER BY event_date"))
    # airspace model (python src/airspace.py) + coastlines for the map
    air_path = ROOT / "data" / "clean" / "airspace_routes.json"
    D["air"] = json.loads(air_path.read_text()) if air_path.exists() else None
    D["land"] = json.loads((SEED / "geo" / "land.json").read_text())
    # monthly brief (python src/monthly_brief.py)
    brief = ROOT / "docs" / "briefs" / "latest.json"
    D["brief"] = json.loads(brief.read_text()) if brief.exists() else None
    # --- analyst layer: concentration, share shift, control charts, operations vs profit
    D["hhi"] = recs(q("SELECT month_date m, hhi, top2_share_pct top2, leader_share_pct lead FROM v_market_concentration ORDER BY m"))
    D["shift"] = recs(q("""SELECT month_date m, CASE WHEN airline_group IN ('IndiGo','Air India Group','Akasa Air','SpiceJet')
                             THEN airline_group ELSE 'Others' END a, ROUND(SUM(shift_pp), 2) d
                           FROM v_share_shift GROUP BY 1, 2 ORDER BY 1"""))
    D["spc"] = recs(q("""SELECT airline_group a, metric k, month_date m, value v, centre c, lower_limit lo, upper_limit hi,
                         out_of_control o FROM v_control_chart
                         WHERE airline_group IN ('IndiGo','Air India Group','Akasa Air') ORDER BY 1, 2, 3"""))
    D["opsfin"] = recs(q("""SELECT q.fiscal_label f, q.quarter_end qe, q.revenue_cr rev, q.net_profit_cr np,
                            ROUND(AVG(g.otp_pct), 1) otp, ROUND(AVG(g.cancellation_rate_pct), 2) cr, COUNT(g.otp_pct) n
                            FROM fact_indigo_quarter q LEFT JOIN v_group_month g ON g.airline_group = 'IndiGo'
                             AND g.month_date BETWEEN date(q.quarter_end, 'start of month', '-2 months') AND q.quarter_end
                            GROUP BY q.quarter_end ORDER BY q.quarter_end"""))
    aud = con.execute("SELECT month_date, coverage, recovered_from, checks_passed, checks_run FROM data_audit ORDER BY 1").fetchall()
    D["audit"] = {"months": [[m[:7], c, rf, ok, run] for m, c, rf, ok, run in aud],
                  "meta": dict(con.execute("SELECT key, value FROM audit_meta").fetchall())}
    D["db_b64"] = base64.b64encode(DB.read_bytes()).decode("ascii")

    html = (SITE / "template.html").read_text(encoding="utf-8")
    # The page is written in three parts (template.html, style.css, app.js) and joined into one file here.
    html = html.replace("/*__CSS__*/", (SITE / "style.css").read_text(encoding="utf-8").rstrip("\n"), 1)
    html = html.replace("/*__JS__*/", (SITE / "app.js").read_text(encoding="utf-8").rstrip("\n"), 1)
    # keep the "how many reports / up to which month" wording in step with the data
    n_rep = con.execute("SELECT COUNT(DISTINCT source_file) FROM fact_reason_month").fetchone()[0]
    s, e = (pd.Timestamp(x) for x in LATEST)
    same_year = s.year == e.year
    swaps = {
        "27 DGCA reports": f"{n_rep} DGCA reports",
        "27 monthly reports": f"{n_rep} monthly reports",
        "January 2023 to September 2026": f"January 2023 to {e:%B %Y}",
        "Jan 2023 to Sep 2026": f"Jan 2023 to {e:%b %Y}",
        "(JUL 2025 – SEP 2026)": f"(JUL 2025 – {e:%b %Y}".upper() + ")",
        "After (Mar – Sep 2026)": f"After (Mar 2026 – {e:%b %Y})",
        "Jul – Sep 2026 averages": (f"{s:%b} – {e:%b %Y}" if same_year else f"{s:%b %Y} – {e:%b %Y}") + " averages",
        "Averages for July–September 2026": "Averages for " + (f"{s:%B}–{e:%B %Y}" if same_year else f"{s:%B %Y}–{e:%B %Y}"),
    }
    for a, b in swaps.items():
        html = html.replace(a, b)
    data = json.dumps(D, separators=(",", ":"), ensure_ascii=False).replace("</", "<\\/")
    (SITE / "index.html").write_text(html.replace("__DATA__", data), encoding="utf-8")
    print(f"[site] index.html written ({len(html) // 1024} KB template + data) | "
          f"control-chart flags {sum(r['o'] for r in D['spc'])} | record HHI {max(r['hhi'] for r in D['hhi']):.0f} | "
          f"forecast {[(p['m'][:7], p['p']) for p in D['fc']['points']]} (backtest error {D['fc']['mape_pct']}%)")


if __name__ == "__main__":
    main()
