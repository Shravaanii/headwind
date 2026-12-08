-- =====================================================================
-- Headwind: views (run automatically by src/load_all.py)
-- =====================================================================

-- Airline groups per month. Before the late-2024 merger, Air India, Vistara and AIX Connect are reported
-- separately; this view combines them so 'Air India Group' is one comparable series.
-- Rates are weighted by passengers (DGCA does not publish flights per airline, so this is an approximation).
-- Complaints per 10k is recalculated from counts: complaints / (passengers_lakh * 100,000) * 10,000.
CREATE VIEW IF NOT EXISTS v_group_month AS
SELECT f.month_date,
       a.airline_group,
       m.crisis_phase,
       ROUND(SUM(f.passengers_lakh), 2)                                                     AS passengers_lakh,
       ROUND(SUM(f.market_share_pct), 1)                                                    AS market_share_pct,
       ROUND(SUM(f.load_factor_pct * f.passengers_lakh) / NULLIF(SUM(CASE WHEN f.load_factor_pct IS NOT NULL
             THEN f.passengers_lakh END), 0), 1)                                            AS load_factor_pct,
       ROUND(SUM(f.cancellation_rate_pct * f.passengers_lakh) / NULLIF(SUM(CASE WHEN f.cancellation_rate_pct IS NOT NULL
             THEN f.passengers_lakh END), 0), 2)                                            AS cancellation_rate_pct,
       ROUND(SUM(f.otp_pct * f.passengers_lakh) / NULLIF(SUM(CASE WHEN f.otp_pct IS NOT NULL
             THEN f.passengers_lakh END), 0), 1)                                            AS otp_pct,
       SUM(f.complaints)                                                                    AS complaints,
       ROUND(SUM(f.complaints) / NULLIF(SUM(CASE WHEN f.complaints IS NOT NULL
             THEN f.passengers_lakh END) * 10.0, 0), 2)                                     AS complaints_per_10k
FROM fact_airline_month f
JOIN dim_airline a ON a.airline_id = f.airline_id
JOIN dim_month m   ON m.month_date = f.month_date
GROUP BY f.month_date, a.airline_group, m.crisis_phase;

-- Average of each metric by airline group and crisis phase (months with data only)
CREATE VIEW IF NOT EXISTS v_group_phase AS
SELECT airline_group, crisis_phase,
       COUNT(otp_pct)                         AS months_with_rates,
       ROUND(AVG(market_share_pct), 1)        AS avg_market_share_pct,
       ROUND(AVG(otp_pct), 1)                 AS avg_otp_pct,
       ROUND(AVG(cancellation_rate_pct), 2)   AS avg_cancellation_rate_pct,
       ROUND(AVG(complaints_per_10k), 2)      AS avg_complaints_per_10k
FROM v_group_month
GROUP BY airline_group, crisis_phase;

-- ---------------------------------------------------------------------------------------------
-- Market concentration: Herfindahl-Hirschman Index (HHI) = sum of squared market shares (0-10,000).
-- Above 1,800 counts as "highly concentrated" under the 2023 US Merger Guidelines.
DROP VIEW IF EXISTS v_market_concentration;
CREATE VIEW v_market_concentration AS
WITH r AS (
    SELECT month_date, airline_group, market_share_pct AS ms,
           ROW_NUMBER() OVER (PARTITION BY month_date ORDER BY market_share_pct DESC) AS rk
    FROM v_group_month WHERE market_share_pct IS NOT NULL)
SELECT month_date,
       ROUND(SUM(ms * ms))                              AS hhi,
       ROUND(SUM(CASE WHEN rk <= 2 THEN ms END), 1)     AS top2_share_pct,
       ROUND(MAX(CASE WHEN rk = 1 THEN ms END), 1)      AS leader_share_pct,
       COUNT(*)                                         AS n_groups
FROM r GROUP BY month_date;

-- Who gained when IndiGo stumbled: each group's market share minus its Jul-Sep 2025 average (percentage points).
DROP VIEW IF EXISTS v_share_shift;
CREATE VIEW v_share_shift AS
WITH base AS (
    SELECT airline_group, AVG(market_share_pct) AS base_ms
    FROM v_group_month WHERE month_date BETWEEN '2025-07-01' AND '2025-09-01' GROUP BY airline_group)
SELECT g.month_date, g.airline_group, ROUND(b.base_ms, 2) AS base_share_pct, g.market_share_pct,
       ROUND(g.market_share_pct - b.base_ms, 2) AS shift_pp
FROM v_group_month g JOIN base b USING (airline_group)
WHERE g.month_date >= '2025-07-01';

-- Statistical process control (individuals chart). Normal range = baseline mean +/- 3 sigma, where
-- sigma = average moving range / 1.128 over report months up to Jun 2025. Points outside are "out of control".
DROP VIEW IF EXISTS v_control_chart;
CREATE VIEW v_control_chart AS
WITH s AS (
    SELECT airline_group, 'on_time_pct' AS metric, month_date, otp_pct AS v FROM v_group_month WHERE otp_pct IS NOT NULL
    UNION ALL
    SELECT airline_group, 'cancellation_pct', month_date, cancellation_rate_pct FROM v_group_month WHERE cancellation_rate_pct IS NOT NULL),
mr AS (
    SELECT *, ABS(v - LAG(v) OVER (PARTITION BY airline_group, metric ORDER BY month_date)) AS moving_range FROM s),
lim AS (
    SELECT airline_group, metric, AVG(v) AS mean_v, AVG(moving_range) / 1.128 AS sigma
    FROM mr WHERE month_date <= '2025-06-01' GROUP BY airline_group, metric)
SELECT s.airline_group, s.metric, s.month_date, s.v AS value,
       ROUND(l.mean_v, 2) AS centre, ROUND(l.sigma, 3) AS sigma,
       MAX(0, ROUND(l.mean_v - 3 * l.sigma, 2)) AS lower_limit, ROUND(l.mean_v + 3 * l.sigma, 2) AS upper_limit,
       CASE WHEN s.v < l.mean_v - 3 * l.sigma OR s.v > l.mean_v + 3 * l.sigma THEN 1 ELSE 0 END AS out_of_control
FROM s JOIN lim l USING (airline_group, metric);
