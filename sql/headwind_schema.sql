-- =====================================================================
-- Headwind: schema (SQLite)
-- Airline and airport reliability from DGCA monthly domestic traffic reports
-- Conventions
--   * One row per month is keyed by month_date = 'YYYY-MM-01'
--   * Percentages stored as numbers 0-100 exactly as DGCA prints them
--   * Passengers in lakh (1 lakh = 100,000), as DGCA prints them
--   * Every fact row records the PDF it came from (source_file)
-- =====================================================================
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS dim_month (
    month_date    TEXT PRIMARY KEY,
    cal_year      INTEGER NOT NULL,
    cal_month     INTEGER NOT NULL,
    fiscal_year   INTEGER NOT NULL,          -- FY ends in this year (Apr-Mar)
    crisis_phase  TEXT NOT NULL CHECK (crisis_phase IN ('before','build_up','crisis','after'))
);

-- Airline names change between reports (Indigo / IndiGo, Spice Jet / SpiceJet) and airlines merged
-- (Vistara and AIX Connect into Air India Group, late 2024). airline_group keeps a consistent series.
CREATE TABLE IF NOT EXISTS dim_airline (
    airline_id    INTEGER PRIMARY KEY,
    airline_name  TEXT NOT NULL UNIQUE,      -- clean display name
    airline_group TEXT NOT NULL,             -- e.g. 'Air India Group' for Air India, Vistara, AIX Connect
    business_model TEXT,                     -- 'low_cost', 'full_service', 'regional'
    notes         TEXT
);

CREATE TABLE IF NOT EXISTS map_airline_alias (
    alias         TEXT PRIMARY KEY,          -- exactly as printed in a report, lower-cased
    airline_id    INTEGER NOT NULL REFERENCES dim_airline(airline_id)
);

CREATE TABLE IF NOT EXISTS dim_airport (
    airport_code  TEXT PRIMARY KEY,          -- IATA
    city          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dim_event (
    event_date    TEXT PRIMARY KEY,
    label         TEXT NOT NULL,
    source_url    TEXT
);

-- Industry totals per month
CREATE TABLE IF NOT EXISTS fact_industry_month (
    month_date            TEXT PRIMARY KEY REFERENCES dim_month(month_date),
    passengers_lakh       REAL,
    cancellation_rate_pct REAL,
    complaints            INTEGER,
    complaints_per_10k    REAL,
    denied_boarding_pax   INTEGER,           -- CAR Section 3 summary table
    pax_affected_cancellations INTEGER,
    pax_affected_delays   INTEGER,           -- delays beyond 2 hours
    comp_denied_lakh      REAL,              -- Rs lakh spent on facilities/compensation: denied boarding
    comp_cancel_lakh      REAL,              -- ... cancellations
    comp_delay_lakh       REAL,              -- ... delays
    otp_airport_set       TEXT,              -- 'four', 'six' or 'ten' airports in that month's OTP
    source_file           TEXT                -- NULL when the month's own report is missing
);

-- One row per airline per month
CREATE TABLE IF NOT EXISTS fact_airline_month (
    month_date            TEXT NOT NULL REFERENCES dim_month(month_date),
    airline_id            INTEGER NOT NULL REFERENCES dim_airline(airline_id),
    passengers_lakh       REAL,
    market_share_pct      REAL,
    load_factor_pct       REAL,
    cancellation_rate_pct REAL,
    otp_pct               REAL,              -- on-time performance at the metro airports DGCA covers that month
    complaints            INTEGER,
    complaints_per_10k    REAL,
    source_file           TEXT NOT NULL,     -- report used for passengers (latest report covering the month)
    PRIMARY KEY (month_date, airline_id)
);

-- On-time performance by airline at each airport
CREATE TABLE IF NOT EXISTS fact_airline_airport_otp (
    month_date    TEXT NOT NULL REFERENCES dim_month(month_date),
    airline_id    INTEGER NOT NULL REFERENCES dim_airline(airline_id),
    airport_code  TEXT NOT NULL REFERENCES dim_airport(airport_code),
    otp_pct       REAL NOT NULL,
    source_file   TEXT NOT NULL,
    PRIMARY KEY (month_date, airline_id, airport_code)
);

-- Airport-level on-time performance (all airlines combined; DGCA prints this from mid-2025)
CREATE TABLE IF NOT EXISTS fact_airport_otp (
    month_date    TEXT NOT NULL REFERENCES dim_month(month_date),
    airport_code  TEXT NOT NULL REFERENCES dim_airport(airport_code),
    otp_pct       REAL NOT NULL,
    source_file   TEXT NOT NULL,
    PRIMARY KEY (month_date, airport_code)
);

-- Reason breakdowns, long format (cancellations, complaints, delays)
CREATE TABLE IF NOT EXISTS fact_reason_month (
    month_date    TEXT NOT NULL REFERENCES dim_month(month_date),
    reason_type   TEXT NOT NULL CHECK (reason_type IN ('cancellation','complaint','delay')),
    reason        TEXT NOT NULL,
    share_pct     REAL NOT NULL,
    source_file   TEXT NOT NULL,
    PRIMARY KEY (month_date, reason_type, reason)
);

CREATE INDEX IF NOT EXISTS idx_airline_month ON fact_airline_month (airline_id, month_date);

-- IndiGo (InterGlobe Aviation) quarterly results, Rs crore, consolidated. Source: company filings via Screener.in
DROP TABLE IF EXISTS fact_indigo_quarter;
CREATE TABLE fact_indigo_quarter (
    quarter_end         TEXT PRIMARY KEY,   -- e.g. 2025-12-31
    fiscal_label        TEXT NOT NULL,      -- e.g. Q3 FY26
    revenue_cr          REAL, expenses_cr REAL, operating_profit_cr REAL, other_income_cr REAL,
    interest_cr         REAL, depreciation_cr REAL, pbt_cr REAL, net_profit_cr REAL,
    source              TEXT
);
