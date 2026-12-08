# Headwind: India's airlines, by the numbers

**India's biggest airline cancelled 1 in 10 flights in December 2025. The data saw it coming.**

I went through 27 monthly reports from DGCA, India's aviation regulator, covering January 2023 to September 2026. I wanted to understand what really happened during the IndiGo crisis, using official numbers instead of headlines: what went wrong, whether there was a warning sign, who gained, what it cost, and how closed skies over Pakistan and Iran are making flights from India longer.

I called it *Headwind* because a headwind is wind that pushes against a plane and slows it down. Since 2025, a lot has been pushing against Indian airlines: a crew shortage, two closed airspaces and rising fuel prices.

**Live site:** [shravaanii.github.io/headwind](https://shravaanii.github.io/headwind/)

**Built with:** Python · SQL (SQLite) · JavaScript · GitHub Actions

---

## The main findings

| | |
|---|---|
| **10,46,552** | passengers had their flight cancelled in December 2025, about 28 times a normal month |
| **November 2025** | IndiGo's on-time numbers fell outside their normal range, one month before the collapse |
| **5,152** | the market's concentration score in July 2026, the highest ever. Two airline groups carry 91% of passengers |
| **−78%** | IndiGo's profit in October–December 2025 compared with a year before (₹549 crore, down from ₹2,449 crore) |
| **+979 km** | extra distance on a Delhi–London flight because planes can't fly over Pakistan |

**What I'd do about it:** check every month whether flights are running inside their normal range, and be careful when almost everyone flies with one or two airlines.

## The story, in 13 points
1. **December 2025 was 28 times worse than a normal month.** 10.5 lakh passengers had a flight cancelled, against about 37,000 normally. 9.8 lakh of them were flying IndiGo.
2. **People didn't stop flying IndiGo.** Its share of passengers fell from 65.6% in October 2025 to 59.6% in December, but it was back to 63.6% the next month and reached a record 67.4% by July 2026.
3. **Complaints stayed high, but at every airline.** IndiGo now gets about 7 times more complaints per passenger than before the crisis. But Air India and Akasa, which had no crisis, get about 5 times more too. IndiGo still gets the fewest complaints of the big airlines. *My first answer was wrong here; comparing with other airlines fixed it.*
4. **The crisis left a luggage problem.** Bags went from about 1 in 5 complaints to more than half in February 2026.
5. **Mumbai airport is the worst for delays** in 26 of 27 months, about 20 points behind Chennai.
6. **SpiceJet quietly collapsed.** Its share of passengers fell from 7.3% to 0.6%, and it cancelled 1 in 5 flights in August–September 2026.
7. **There was a warning sign a month early.** A simple check, set up only with data from before the crisis, flagged IndiGo's on-time numbers in November 2025.
8. **The cost:** airlines spent ₹2,428 lakh looking after stranded passengers in December 2025 (normally ₹25–140 lakh), and IndiGo's profit for that quarter fell 78%.
9. **Small regional airlines struggle the most.** Alliance Air gets about 65 times IndiGo's complaint rate, and Indiaone Air cancelled 13.9% of its flights.
10. **Forecast:** about 1.45 crore passengers expected in December 2026. The forecast updates itself every time a new report comes out.
11. **Closed skies add about 1,000 km to Delhi's flights to Europe and North America.** Mumbai and Bengaluru flights barely notice. Some flights become too long for their planes, which matches Air India really stopping its Delhi–Washington flight.
12. **The big airlines got bigger.** Air India and SpiceJet gained passengers for about a month, then the market became more lopsided than ever.
13. **Being on time didn't guarantee profit.** IndiGo lost money in 2026 even while 80–91% of its flights were on time.

The full write-up, in plain language: [`docs/FINDINGS.md`](docs/FINDINGS.md)

## What's on the website
- **The headline numbers** and a short summary at the top
- **The crisis, step by step:** the chart changes as you scroll
- **The early warning:** a chart showing each airline's normal range, and the months that fell outside it
- **The market:** who gained, how long it lasted, and how much the market depends on two airlines
- **The money:** IndiGo's profit next to its on-time record
- **Closed skies:** an interactive map. Pick a route and see how much longer it gets
- **Complaints, every airline's scorecard, airports and the forecast**
- **Check any number yourself:** the whole database runs inside the page, so you can ask it questions in SQL
- **Traveller tools:** should I book this flight, will my bag fit, what can I do on a layover
- **How I built it:** month-by-month data checks, and downloads of the data

## How it works
```mermaid
flowchart LR
    A["DGCA monthly reports<br/>(27 PDFs)"] -->|download| B["Read the tables<br/>out of the PDFs"]
    B --> C["Clean data files"]
    C -->|load + check| D[("Database")]
    Q2["IndiGo's quarterly results"] --> D
    D --> V["SQL: concentration score,<br/>share changes, normal ranges"]
    N["World map shapes"] -->|shortest path| R["Detour model<br/>26 routes"]
    V --> S["Website"]
    R --> S
    D --> M["Monthly summary"]
    M --> S
    G["Runs every Monday<br/>(GitHub Actions)"] -.-> A
```

**Step by step:**
1. **Download** (`src/fetch_dgca.py`): gets each monthly report from DGCA's website. The file names aren't consistent, so it tries the different naming patterns DGCA has used.
2. **Read the PDFs** (`src/parse_dgca.py`): pulls 7 tables out of each 17–20 page report. The labels on DGCA's charts aren't always in the same order, so it uses where each word sits on the page to match labels to numbers.
3. **Load and check** (`src/load_all.py`): puts everything into a SQLite database and runs automatic checks to catch mistakes. All of them pass:
   - each month, the airlines' shares add up to 100%
   - airline complaints add up exactly to DGCA's total
   - complaints per 10,000 passengers match the raw numbers
   - the reasons for cancellations and delays add up to 100%
   - no percentage is below 0 or above 100

   It also builds a month-by-month check table (`data_audit`): 136 of 136 checks pass.
4. **The analysis in SQL** (`sql/headwind_views.sql`, `sql/headwind_queries.sql`): 18 queries and 5 saved views, including:
   - **concentration score:** square each airline group's share and add them up
   - **share changes:** each airline's share compared with its July–September 2025 average
   - **normal ranges:** each airline's average, plus or minus 3 times its typical month-to-month change, using only months up to June 2025
5. **Closed skies** (`src/airspace.py`): for each route, finds the shortest way around the closed areas on a globe (using Dijkstra's shortest-path algorithm), then turns the extra distance into time, fuel and cost.
6. **Monthly summary** (`src/monthly_brief.py`): writes a short summary of the latest month, straight from the database.
7. **Website** (`src/build_site.py`): works out every number on the page from the database and builds `site/index.html`.
8. **Automatic updates** (`.github/workflows/monthly-refresh.yml`): every Monday, GitHub runs steps 1–7. When DGCA has published a new report, the data, the forecast, the summary and the website all update by themselves.

## Run it yourself
```
pip install -r requirements.txt
python src/fetch_dgca.py
python src/parse_dgca.py
python src/load_all.py
python src/airspace.py
python src/monthly_brief.py
python src/build_site.py
```
To put the site online for free: [`docs/PUBLISH_SITE.md`](docs/PUBLISH_SITE.md)

## Things to keep in mind
- **Every number can be traced** back to the report it came from (the `source_file` column).
- **When the same number appears in two reports, they match.** 718 numbers appear in more than one report (361 passenger counts and 357 seat-filling figures). Only one was ever changed later: Air India's August 2023 seat-filling figure went from 84.5% to 84.7%. I use the newest version.
- **Missing months:** 18 of the 45 months have no report on DGCA's website, including January, March and April 2026. I never fill gaps with guesses. Passenger numbers still cover 41 months, because each report repeats the earlier months of the year. Other numbers cover the 27 months with a report.
- **Air India Group** counts Air India, Vistara and AIX Connect together (they merged in late 2024).
- **The normal ranges** also flag monsoon months, so a warning means "take a closer look", not automatically "crisis".
- **The closed-skies numbers are the shortest possible detours.** Real planes follow fixed air routes, so real detours are a bit longer (airlines reported up to 3 extra hours). The map shows where planes avoid flying, not country borders.
- **What, not why:** the data shows what happened and when. It can't always prove why.

## What's in this repository
```
src/      the Python scripts (download, read PDFs, load, closed-skies model, summary, website)
sql/      database design, saved views and the analysis queries
data/     reference tables (airlines, airports, crisis timeline, IndiGo results, map shapes),
          cleaned data, the database, and CSV copies of every table (data/export/).
          The PDFs are downloaded by fetch_dgca.py.
site/     the website
docs/     findings, monthly summary, how to publish, data-cleaning notes
```
