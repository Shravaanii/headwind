# Cleaning log: how the raw reports were tidied up

| Step | What I did | Why |
|---|---|---|
| Download | Found 27 of the 45 months on DGCA's website, trying about 36 possible file names for each month | DGCA names its files differently every time (for example `April2023.pdf` and `traffic Data Oct 25.pdf`) |
| Reading bar charts | Read each bar's label and number as a line of text | That's how the numbers come out of the PDF |
| Reading pie charts | Matched each label to its number by where they sit on the page | The labels come out of the PDF in a random order |
| Reading tables | Worked out which column each number belongs to from its position on the page, then matched airline names to one master list | Column headings wrap over two lines and pick up words from the table title |
| Starred numbers | Kept numbers with a footnote star (for example Vistara's `4.15*`) as normal numbers | The star only means "part of the month", not a different value |
| Repeated numbers | When several reports give the same month, I used the newest report. 361 passenger numbers and 357 seat-filling numbers repeat; only one was ever changed (Air India, Aug 2023: 84.5% → 84.7%), and it's recorded in `audit_revisions` | A later report may correct an earlier one |
| Airline names | Treated "Indigo" and "IndiGo", "Spice Jet" and "SpiceJet", and "Air Asia" and "AIX Connect" as the same airline (list in `data/seed/map_airline_alias.csv`) | So each airline appears once, under one name |
| Airline groups | Counted Air India, Vistara and AIX Connect together as "Air India Group", combining their rates using passenger numbers | They merged in late 2024, and DGCA reports them as one group after that |
| Crisis phases | Before: up to Sep 2025. Build-up: Oct–Nov 2025. Crisis: Dec 2025 – Feb 2026. After: Mar 2026 onwards | My own judgment, based on the timeline of events (`data/seed/dim_event.csv`) |
| Checks | 6 automatic checks in `src/load_all.py`, plus a month-by-month check table (`data_audit`). All pass | To catch reading mistakes before they reach the analysis |
