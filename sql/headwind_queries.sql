-- =====================================================================
-- Headwind: analysis queries (SQLite)
-- Each query answers one question from the README. Run in DB Browser for SQLite / DBeaver / sqlite3.
-- =====================================================================

-- ---------------------------------------------------------------------
-- A1. How big was the crisis? December 2025 compared with the average 'before' month
--     (window: CROSS JOIN with an aggregate; ratio = how many times bigger)
-- ---------------------------------------------------------------------
WITH normal AS (
    SELECT AVG(i.cancellation_rate_pct)      AS canc,
           AVG(i.complaints)                 AS complaints,
           AVG(i.pax_affected_cancellations) AS pax_canc,
           AVG(i.pax_affected_delays)        AS pax_delay
    FROM fact_industry_month i JOIN dim_month m USING (month_date)
    WHERE m.crisis_phase = 'before' AND i.source_file IS NOT NULL
)
SELECT i.month_date,
       i.cancellation_rate_pct,            ROUND(i.cancellation_rate_pct / n.canc, 1)      AS x_normal_cancellations,
       i.complaints,                       ROUND(i.complaints / n.complaints, 1)           AS x_normal_complaints,
       i.pax_affected_cancellations,       ROUND(i.pax_affected_cancellations / n.pax_canc, 1) AS x_normal_pax_cancelled,
       i.pax_affected_delays,              ROUND(i.pax_affected_delays / n.pax_delay, 1)   AS x_normal_pax_delayed
FROM fact_industry_month i CROSS JOIN normal n
WHERE i.month_date = '2025-12-01';

-- ---------------------------------------------------------------------
-- A2. Crisis timeline: industry month by month with change vs the previous available report (LAG)
-- ---------------------------------------------------------------------
SELECT month_date, crisis_phase, cancellation_rate_pct, complaints, complaints_per_10k, pax_affected_cancellations,
       complaints - LAG(complaints) OVER (ORDER BY month_date)                         AS complaints_change,
       ROUND(cancellation_rate_pct - LAG(cancellation_rate_pct) OVER (ORDER BY month_date), 2) AS canc_change_pts
FROM fact_industry_month JOIN dim_month USING (month_date)
WHERE source_file IS NOT NULL AND month_date >= '2025-06-01'
ORDER BY month_date;

-- ---------------------------------------------------------------------
-- A3. Who switched? Market share change in Dec 2025 vs Nov 2025 and how fast IndiGo won it back
-- ---------------------------------------------------------------------
SELECT month_date, airline_group, market_share_pct,
       ROUND(market_share_pct - LAG(market_share_pct) OVER (PARTITION BY airline_group ORDER BY month_date), 1) AS change_pts
FROM v_group_month
WHERE airline_group IN ('IndiGo', 'Air India Group', 'Akasa Air', 'SpiceJet')
  AND month_date BETWEEN '2025-09-01' AND '2026-09-01'
ORDER BY airline_group, month_date;

-- ---------------------------------------------------------------------
-- A4. Airline scorecard by crisis phase (the 'before' vs 'after' table for the dashboard)
-- ---------------------------------------------------------------------
SELECT airline_group, crisis_phase, months_with_rates, avg_market_share_pct, avg_otp_pct,
       avg_cancellation_rate_pct, avg_complaints_per_10k
FROM v_group_phase
WHERE airline_group IN ('IndiGo', 'Air India Group', 'Akasa Air', 'SpiceJet')
ORDER BY airline_group,
         CASE crisis_phase WHEN 'before' THEN 1 WHEN 'build_up' THEN 2 WHEN 'crisis' THEN 3 ELSE 4 END;

-- ---------------------------------------------------------------------
-- A5. Did IndiGo's complaints stay high because of the crisis, or did everyone's go up?
--     Compare IndiGo's change with the other large airlines (a simple 'difference-in-differences')
-- ---------------------------------------------------------------------
WITH p AS (
    SELECT CASE WHEN airline_group = 'IndiGo' THEN 'IndiGo' ELSE 'Other large airlines' END AS who,
           crisis_phase, complaints, passengers_lakh
    FROM v_group_month
    WHERE airline_group IN ('IndiGo', 'Air India Group', 'Akasa Air')
      AND crisis_phase IN ('before', 'after') AND complaints IS NOT NULL
), r AS (
    SELECT who, crisis_phase, ROUND(SUM(complaints) / (SUM(passengers_lakh) * 10.0), 2) AS per_10k
    FROM p GROUP BY who, crisis_phase
)
SELECT b.who, b.per_10k AS before_per_10k, a.per_10k AS after_per_10k,
       ROUND(a.per_10k / b.per_10k, 1)  AS times_higher,
       ROUND(a.per_10k - b.per_10k, 2)  AS change
FROM r b JOIN r a ON a.who = b.who AND a.crisis_phase = 'after'
WHERE b.crisis_phase = 'before';

-- ---------------------------------------------------------------------
-- A6. Recovery: first month after Dec 2025 when each airline's on-time % got back to its 'before' average
-- ---------------------------------------------------------------------
WITH base AS (
    SELECT airline_group, AVG(otp_pct) AS before_otp
    FROM v_group_month WHERE crisis_phase = 'before' AND otp_pct IS NOT NULL GROUP BY airline_group
)
SELECT g.airline_group, ROUND(b.before_otp, 1) AS before_avg_otp,
       MIN(CASE WHEN g.otp_pct >= b.before_otp THEN g.month_date END) AS first_month_back_to_normal
FROM v_group_month g JOIN base b USING (airline_group)
WHERE g.month_date > '2025-12-01' AND g.airline_group IN ('IndiGo', 'Air India Group', 'Akasa Air', 'SpiceJet')
GROUP BY g.airline_group, b.before_otp;

-- ---------------------------------------------------------------------
-- A7. Which airport is worst? Rank airports by average on-time % (all airlines), with the gap to the best
-- ---------------------------------------------------------------------
WITH a AS (
    SELECT airport_code, COUNT(*) AS months, ROUND(AVG(otp_pct), 1) AS avg_otp, MIN(otp_pct) AS worst_month_otp
    FROM fact_airport_otp GROUP BY airport_code
)
SELECT a.*, d.city,
       RANK() OVER (ORDER BY avg_otp DESC)                  AS rank_best_to_worst,
       ROUND(MAX(avg_otp) OVER () - avg_otp, 1)             AS gap_to_best_pts
FROM a JOIN dim_airport d USING (airport_code)
ORDER BY avg_otp;

-- ---------------------------------------------------------------------
-- A8. Mumbai every month: was it the worst of the six metros? (longer history from airline-level data)
-- ---------------------------------------------------------------------
WITH x AS (
    SELECT month_date, airport_code, AVG(otp_pct) AS otp
    FROM fact_airline_airport_otp
    WHERE airport_code IN ('BLR', 'DEL', 'HYD', 'BOM')     -- the four airports covered in every month
    GROUP BY month_date, airport_code
), r AS (
    SELECT month_date, airport_code, ROUND(otp, 1) AS otp,
           RANK() OVER (PARTITION BY month_date ORDER BY otp) AS rank_worst_first
    FROM x
)
SELECT airport_code, COUNT(*) AS months,
       SUM(rank_worst_first = 1) AS months_ranked_worst,
       ROUND(AVG(otp), 1) AS avg_otp
FROM r GROUP BY airport_code ORDER BY months_ranked_worst DESC;

-- ---------------------------------------------------------------------
-- A9. What do passengers complain about? Reason mix before vs crisis vs after
-- ---------------------------------------------------------------------
SELECT r.reason,
       ROUND(AVG(CASE WHEN m.crisis_phase = 'before' THEN r.share_pct END), 1) AS before_pct,
       ROUND(AVG(CASE WHEN m.month_date = '2025-12-01' THEN r.share_pct END), 1) AS dec_2025_pct,
       ROUND(AVG(CASE WHEN m.month_date = '2026-02-01' THEN r.share_pct END), 1) AS feb_2026_pct,
       ROUND(AVG(CASE WHEN m.crisis_phase = 'after' THEN r.share_pct END), 1)  AS after_pct
FROM fact_reason_month r JOIN dim_month m USING (month_date)
WHERE r.reason_type = 'complaint'
GROUP BY r.reason ORDER BY after_pct DESC;

-- ---------------------------------------------------------------------
-- A10. Why were flights cancelled? Reason mix by phase
-- ---------------------------------------------------------------------
SELECT r.reason,
       ROUND(AVG(CASE WHEN m.crisis_phase = 'before' THEN r.share_pct END), 1) AS before_pct,
       ROUND(AVG(CASE WHEN m.month_date = '2025-12-01' THEN r.share_pct END), 1) AS dec_2025_pct,
       ROUND(AVG(CASE WHEN m.crisis_phase = 'after' THEN r.share_pct END), 1)  AS after_pct
FROM fact_reason_month r JOIN dim_month m USING (month_date)
WHERE r.reason_type = 'cancellation'
GROUP BY r.reason ORDER BY dec_2025_pct DESC;

-- ---------------------------------------------------------------------
-- A11. The quiet collapse: SpiceJet's market share with a 3-month rolling average (window frame)
-- ---------------------------------------------------------------------
SELECT month_date, market_share_pct, otp_pct, cancellation_rate_pct,
       ROUND(AVG(market_share_pct) OVER (ORDER BY month_date ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS share_3m_avg
FROM v_group_month WHERE airline_group = 'SpiceJet'
ORDER BY month_date;

-- ---------------------------------------------------------------------
-- A12. Data coverage (be honest about gaps): which months have their own report
-- ---------------------------------------------------------------------
SELECT m.cal_year,
       COUNT(*)                                          AS months_in_year,
       SUM(i.passengers_lakh IS NOT NULL)                AS months_with_passengers,
       SUM(i.source_file IS NOT NULL)                    AS months_with_full_report
FROM dim_month m LEFT JOIN fact_industry_month i USING (month_date)
GROUP BY m.cal_year;

-- A13. Data audit: which months have their own report, which were recovered, and do the checks pass?
SELECT coverage, COUNT(*) AS months, SUM(checks_passed) || ' of ' || SUM(checks_run) AS checks,
       GROUP_CONCAT(SUBSTR(month_date, 1, 7), ', ') AS months_list
FROM data_audit GROUP BY coverage;

-- A14. Values DGCA revised between reports (the latest report is used)
SELECT * FROM audit_revisions;

-- A15. How concentrated is the market? HHI and the top-2 share, by month (above 1,800 = highly concentrated)
SELECT month_date, hhi, top2_share_pct, leader_share_pct FROM v_market_concentration ORDER BY month_date;

-- A16. Who gained when IndiGo stumbled? Share change vs Jul-Sep 2025, December 2025
SELECT airline_group, base_share_pct, market_share_pct, shift_pp
FROM v_share_shift WHERE month_date = '2025-12-01' ORDER BY shift_pp DESC;

-- A17. Months outside the normal range (3-sigma control limits) for IndiGo
SELECT metric, month_date, value, lower_limit, upper_limit
FROM v_control_chart WHERE airline_group = 'IndiGo' AND out_of_control = 1 ORDER BY month_date;

-- A18. Operations vs profit: IndiGo's quarterly averages next to its reported net profit
-- (fiscal quarters: Q3 FY26 = Oct-Dec 2025; quarterly results loaded from data/seed/indigo_quarterly.csv)
SELECT q.fiscal_label, q.net_profit_cr, ROUND(AVG(g.otp_pct), 1) AS avg_on_time_pct,
       ROUND(AVG(g.cancellation_rate_pct), 2) AS avg_cancellation_pct, COUNT(g.otp_pct) AS months_with_data
FROM fact_indigo_quarter q
LEFT JOIN v_group_month g
  ON g.airline_group = 'IndiGo' AND g.month_date BETWEEN date(q.quarter_end, 'start of month', '-2 months') AND q.quarter_end
GROUP BY q.quarter_end ORDER BY q.quarter_end;
