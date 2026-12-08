-- data_audit: one row per month (Jan 2023 - latest). Built by src/load_all.py after the QA checks.
-- Shows which months have their own DGCA report, how much data each month has, and whether the
-- month's numbers pass the reconciliation checks. NULL in a check column = the check can't run that month.
DROP TABLE IF EXISTS data_audit;
CREATE TABLE data_audit AS
WITH a AS (
    SELECT month_date,
           COUNT(*)                                   AS airline_rows,
           COUNT(otp_pct)                             AS airlines_with_otp,
           ROUND(SUM(passengers_lakh), 2)             AS airline_pax_sum_lakh,
           ROUND(SUM(market_share_pct), 1)            AS share_sum_pct,
           SUM(complaints)                            AS airline_complaints_sum,
           MAX(source_file)                           AS pax_source_file
    FROM fact_airline_month GROUP BY month_date),
ap AS (SELECT month_date, COUNT(*) AS airport_otp_rows FROM fact_airport_otp GROUP BY month_date),
aa AS (SELECT month_date, COUNT(*) AS airline_airport_rows FROM fact_airline_airport_otp GROUP BY month_date),
r  AS (SELECT month_date, COUNT(*) AS reason_rows,
              MAX(ABS(tot - 100)) AS worst_reason_gap
       FROM (SELECT month_date, reason_type, COUNT(*) AS n, SUM(share_pct) AS tot
             FROM fact_reason_month GROUP BY month_date, reason_type) GROUP BY month_date),
base AS (
    SELECT m.month_date,
           i.source_file                                            AS own_report,
           CASE WHEN i.source_file IS NOT NULL THEN 'full report'
                WHEN i.passengers_lakh IS NOT NULL THEN 'passengers only (from a later report)'
                ELSE 'no data' END                                  AS coverage,
           CASE WHEN i.source_file IS NULL AND a.pax_source_file IS NOT NULL THEN a.pax_source_file END
                                                                    AS recovered_from,
           COALESCE(a.airline_rows, 0)                              AS airline_rows,
           COALESCE(a.airlines_with_otp, 0)                         AS airlines_with_otp,
           COALESCE(ap.airport_otp_rows, 0)                         AS airport_otp_rows,
           COALESCE(aa.airline_airport_rows, 0)                     AS airline_airport_rows,
           COALESCE(r.reason_rows, 0)                               AS reason_rows,
           i.passengers_lakh                                        AS industry_pax_lakh,
           a.airline_pax_sum_lakh,
           a.share_sum_pct,
           -- checks (1 = pass, 0 = fail, NULL = not applicable)
           CASE WHEN i.passengers_lakh IS NULL OR a.airline_pax_sum_lakh IS NULL THEN NULL
                WHEN ABS(i.passengers_lakh - a.airline_pax_sum_lakh) <= 0.5 THEN 1 ELSE 0 END  AS chk_pax_adds_up,
           CASE WHEN a.share_sum_pct IS NULL THEN NULL
                WHEN ABS(a.share_sum_pct - 100) <= 1 THEN 1 ELSE 0 END                         AS chk_shares_100,
           CASE WHEN i.complaints IS NULL THEN NULL
                WHEN i.complaints = a.airline_complaints_sum THEN 1 ELSE 0 END                 AS chk_complaints_add_up,
           CASE WHEN r.worst_reason_gap IS NULL THEN NULL
                WHEN r.worst_reason_gap <= 1 THEN 1 ELSE 0 END                                 AS chk_reasons_100
    FROM dim_month m
    LEFT JOIN fact_industry_month i USING (month_date)
    LEFT JOIN a  USING (month_date)
    LEFT JOIN ap USING (month_date)
    LEFT JOIN aa USING (month_date)
    LEFT JOIN r  USING (month_date))
SELECT base.*,
       (chk_pax_adds_up IS NOT NULL) + (chk_shares_100 IS NOT NULL)
         + (chk_complaints_add_up IS NOT NULL) + (chk_reasons_100 IS NOT NULL)          AS checks_run,
       COALESCE(chk_pax_adds_up, 0) + COALESCE(chk_shares_100, 0)
         + COALESCE(chk_complaints_add_up, 0) + COALESCE(chk_reasons_100, 0)           AS checks_passed
FROM base ORDER BY month_date;

-- Summary by coverage type (used in the README and on the site)
DROP VIEW IF EXISTS v_audit_summary;
CREATE VIEW v_audit_summary AS
SELECT coverage, COUNT(*) AS months, SUM(checks_run) AS checks_run, SUM(checks_passed) AS checks_passed,
       GROUP_CONCAT(SUBSTR(month_date, 1, 7), ', ') AS month_list
FROM data_audit GROUP BY coverage;
