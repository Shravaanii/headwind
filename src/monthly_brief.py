"""Writes the monthly aviation brief: docs/briefs/latest.md (+ a dated copy and latest.json for the site).

    python src/monthly_brief.py

Every sentence is built straight from the database, so every number is exact.
"""
import json, pathlib, sqlite3

ROOT = pathlib.Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "headwind.db"
OUT = ROOT / "docs" / "briefs"
MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
lbl = lambda m: f"{MON[int(m[5:7]) - 1]} {m[:4]}"


def facts(con):
    q = lambda s, *a: con.execute(s, a).fetchall()
    rep = [r[0] for r in q("SELECT month_date FROM fact_industry_month WHERE source_file IS NOT NULL ORDER BY month_date")]
    cur, prev = rep[-1], rep[-2]
    ind = {m: dict(zip(["p", "cr", "co", "c10", "pc"], q(
        "SELECT passengers_lakh, cancellation_rate_pct, complaints, complaints_per_10k, pax_affected_cancellations "
        "FROM fact_industry_month WHERE month_date = ?", m)[0])) for m in (cur, prev)}
    yoy = q("SELECT passengers_lakh FROM fact_industry_month WHERE month_date = date(?, '-1 year')", cur)
    groups = q("SELECT airline_group, market_share_pct, otp_pct, cancellation_rate_pct, complaints_per_10k FROM v_group_month "
               "WHERE month_date = ? AND market_share_pct > 0.3 ORDER BY market_share_pct DESC", cur)
    flags = q("SELECT airline_group, metric, value, lower_limit, upper_limit FROM v_control_chart "
              "WHERE month_date = ? AND out_of_control = 1 ORDER BY airline_group", cur)
    hhi = q("SELECT hhi, top2_share_pct FROM v_market_concentration WHERE month_date = ?", cur)
    worst_ap = q("SELECT d.city, a.otp_pct FROM fact_airport_otp a JOIN dim_airport d USING (airport_code) "
                 "WHERE month_date = ? ORDER BY otp_pct LIMIT 1", cur)
    f = [f"This is {lbl(cur)}, the latest month with a DGCA report. It's compared with {lbl(prev)}, the report before it."]
    p = ind[cur]["p"]
    if yoy and yoy[0][0]:
        ch = (p / yoy[0][0] - 1) * 100
        f.append(f"{p:.1f} lakh people flew within India, {abs(ch):.1f}% {'more' if ch >= 0 else 'fewer'} than a year before.")
    else:
        f.append(f"{p:.1f} lakh people flew within India.")
    f.append(f"{ind[cur]['cr']:.2f}% of flights were cancelled ({ind[prev]['cr']:.2f}% in the report before), "
             f"affecting {int(ind[cur]['pc'] or 0):,} passengers.")
    f.append(f"Passengers made {ind[cur]['co']:,} complaints, or {ind[cur]['c10']:.2f} for every 10,000 passengers "
             f"({ind[prev]['c10']:.2f} in the report before).")
    for g in groups:
        bits = [f"{g[1]:.1f}% of passengers"]
        if g[2] is not None: bits.append(f"{g[2]:.1f}% of flights on time")
        if g[3] is not None: bits.append(f"{g[3]:.2f}% cancelled")
        if g[4] is not None: bits.append(f"{g[4]:.2f} complaints per 10,000 passengers")
        f.append(f"{g[0]}: " + ", ".join(bits) + ".")
    names = {"on_time_pct": "flights on time", "cancellation_pct": "flights cancelled"}
    if flags:
        f.append("Outside their normal range this month: " +
                 "; ".join(f"{a}, {v}% {names[k]} (normal is {lo}–{hi}%)" for a, k, v, lo, hi in flags) + ".")
    else:
        f.append("No airline was outside its normal range this month.")
    if hhi:
        f.append(f"The two biggest airline groups carried {hhi[0][1]}% of all passengers (concentration score {hhi[0][0]:,.0f}).")
    if worst_ap:
        f.append(f"The airport with the most delays was {worst_ap[0][0]}, where {worst_ap[0][1]}% of flights were on time.")
    return cur, f


def main():
    con = sqlite3.connect(DB)
    month, lines = facts(con)
    body = f"# Monthly brief: {lbl(month)}\n\n" + "\n".join(f"- {l}" for l in lines)
    body += "\n\n_Source: DGCA monthly reports. Written automatically from the database each month._\n"
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "latest.md").write_text(body, encoding="utf-8")
    (OUT / f"{month[:7]}.md").write_text(body, encoding="utf-8")
    (OUT / "latest.json").write_text(json.dumps({"month": month, "facts": lines}), encoding="utf-8")
    print(f"[brief] wrote docs/briefs/latest.md for {lbl(month)}")


if __name__ == "__main__":
    main()
