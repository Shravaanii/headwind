# Headwind: what I found

**India's biggest airline cancelled 1 in 10 flights in December 2025. Here's what the official numbers show about before, during and after.**

**The data:** 27 monthly reports from DGCA (India's aviation regulator), January 2023 to September 2026. Passenger numbers cover 41 of those 45 months. Every number here comes from a SQL query in `sql/headwind_queries.sql`; the query name is in brackets, like [A1].

---

## The short version

December 2025 was the worst month for Indian flyers in this data. More than **10 lakh passengers** had their flight cancelled, about **28 times** more than in a normal month. Complaints were about **46 times** higher.

But people didn't stop flying IndiGo. Within a month it had won its passengers back, and by mid-2026 it was running on time **better than before the crisis** and carrying a **record 67.4%** of all passengers.

Three more things stood out:
- **There was a warning sign a month early.** A simple check flagged IndiGo in November 2025.
- **The big airlines got bigger.** Two airline groups now carry about 9 out of 10 passengers.
- **Being on time didn't guarantee profit.** IndiGo lost money in 2026 even while its flights ran on time.

---

## 1. December 2025 was 28 times worse than a normal month [A1]

| | Normal month (before the crisis) | December 2025 | How many times bigger |
|---|---|---|---|
| Share of flights cancelled | 0.85% | 6.92% | 8× |
| Passengers whose flight was cancelled | about 37,000 | 10,46,552 | 28× |
| Passengers delayed 2+ hours | about 1,67,000 | 8,34,453 | 5× |
| Passenger complaints | about 640 | 29,212 | 46× |

**In everyday terms:** normally, about 1 in 350 passengers has a flight cancelled. In December 2025 it was about 1 in 14. Of the 10.5 lakh people affected, **9.8 lakh were flying IndiGo**.

**Why flights were cancelled [A10]:** crew and scheduling problems (DGCA calls them "operational") caused **63.9%** of cancellations in December 2025. In a normal month it's about 16%. That fits the timing: from 1 November 2025, new rules gave pilots more rest between flights, and airlines needed more crew to fly the same schedule.

## 2. People didn't stop flying IndiGo [A3, A6]

- IndiGo's share of passengers fell from 65.6% in October 2025 to **59.6%** in December, a drop of 6 points in two months.
- Air India picked up most of those passengers.
- But by **January 2026, IndiGo was back to 63.6%**, and in **July 2026 it hit a record 67.4%**.
- Its flights were back on time by **May 2026** (the first month with a report after February). By July–September 2026, **91%** of its flights were on time, its best ever in this data.

**Why it matters:** people were angry, but they came back within a month. When one airline carries two-thirds of all passengers, on many routes there isn't really another option.

## 3. Complaints stayed high, but at every airline, not just IndiGo [A5]

This is the finding where my first answer turned out to be wrong.

| Complaints for every 10,000 passengers | Before the crisis | After the crisis | How many times higher |
|---|---|---|---|
| IndiGo | 0.14 | 1.00 | 7.1× |
| The other big airlines (Air India + Akasa) | 0.60 | 2.91 | 4.9× |

**My first reading:** "IndiGo still gets 7 times more complaints. The crisis damaged it for good."

**After comparing with the other airlines:** complaints went up at **every** big airline, including ones that had no crisis at all. IndiGo's jump is a bit bigger, but it **still gets the fewest complaints per passenger** of the big airlines.

**What this means:** something changed across the whole industry. Maybe people became quicker to complain after such a public crisis, or complaints are now recorded more fully. The reports can't tell us which one; that would need data on individual complaints.

## 4. The crisis left a luggage problem [A9]

- Before the crisis, about **1 in 5** complaints (20%) were about bags.
- In February 2026, two months after the crisis, it was **more than half (58.4%)**.
- It has since settled at about **28%**, still higher than before.

**In everyday terms:** flights got back to normal quickly. Lost and delayed bags took much longer.

## 5. Mumbai airport is the worst for delays, almost every month [A7, A8]

- Four airports appear in every report (Bengaluru, Delhi, Hyderabad, Mumbai). **Mumbai was the worst of them in 26 of 27 months.**
- Across all 10 airports DGCA now covers, Mumbai averages **71.6%** of flights on time, about 20 points behind Chennai (**91.3%**).
- Mumbai was also the **slowest to recover**: 55% on time in February 2026, when every other airport was above 69%.

## 6. SpiceJet's quiet collapse [A11]

While everyone watched IndiGo, SpiceJet slowly faded away:
- Its share of passengers fell from **7.3%** (January 2023) to **0.6%** (September 2026).
- In August and September 2026 it cancelled **about 1 in 5 flights**, and only **17%** of its flights were on time.

## 7. A simple check spotted trouble at IndiGo a month early [v_control_chart, A17]

**The idea:** think of a body temperature check. Each airline has a normal range for how many of its flights run on time, worked out from its own history. A month outside that range means something is off. Factories use the same idea, called a "control chart".

**How I set it up:** the normal range is the average, plus or minus 3 times the typical month-to-month change. I used **only months up to June 2025**, so the check couldn't "know" a crisis was coming.

**What it showed:**
- IndiGo's normal range for on-time flights is 70–92%.
- In **November 2025**, only **69%** of its flights were on time: outside the range, one month before the collapse.
- In December, 62.7% were on time and 9.65% were cancelled. (The normal top end for cancellations is 1.9%.)

**To be fair:** the check also flagged July–September 2024, which was the monsoon, when bad weather delays flights. So a warning means "take a closer look", not automatically "crisis". But with the new pilot rest rules starting on 1 November, November 2025 was a clear warning.

## 8. What the crisis cost

- In December 2025, airlines spent **₹2,428 lakh** on meals, hotels and compensation for passengers whose flights were cancelled. In a normal month it's ₹25–140 lakh. IndiGo spent ₹2,275 lakh of it.
- In October–December 2025, IndiGo took in **6.2% more money** than a year before, but its **profit fell 78%** (₹549 crore, down from ₹2,449 crore). Its results don't say how much of that was because of the crisis.

## 9. Smaller regional airlines

- **Alliance Air:** about 64 complaints for every 10,000 passengers in July–September 2026, roughly 65 times IndiGo's rate. It cancelled 4.3% of its flights.
- **Indiaone Air:** cancelled 13.9% of its flights, and only about half its seats had people in them.
- **Star Air and Fly91:** about 1 in 100 flights cancelled. DGCA doesn't include them in its on-time figures.

## 10. Forecast

About **132 lakh** passengers in October 2026, **143 lakh** in November and **145 lakh** in December. On past months, this method was off by **4.6%** on average (tested 54 times). The forecast moves forward by itself each time a new report comes out.

## 11. Two walls in the sky: closed airspace

Since 23 April 2025, Indian planes haven't been allowed to fly over Pakistan, and Pakistan keeps extending the ban month by month (latest: to 23 December 2026). In early 2026, Indian airlines also stopped flying over Iran. Planes have to go around, so I worked out the shortest way around for 26 real routes.

- **Delhi is hit hardest.** Flights from Delhi to Europe and North America are about **930–1,120 km longer** with Pakistan closed, roughly **70–80 extra minutes**. Delhi–London goes from 7,131 km to 8,110 km.
- **Mumbai and Bengaluru barely notice.** Their flights add only 130–310 km, because they already fly south of Pakistan.
- **Avoiding Iran as well** makes Delhi's flights to Europe and North America **1,000–1,600 km longer** than normal. Flights to Central Asia (Almaty, Tashkent) become 3–4 times as long, because every direct path is blocked.
- **Some flights become too long for their planes.** With Pakistan closed, 4 Delhi–North America routes are longer than their planes can fly without stopping. Delhi–Washington is the clearest case, and Air India stopped flying it in September 2025. With Iran avoided too, 7 of the 26 routes are too long, and Air India now stops some North America flights in Vienna to refuel.
- **Cost per flight:** Delhi–London with Pakistan closed burns about 6.5 tonnes of extra fuel. That's about $8,200, or about ₹3,000 per passenger when the plane is 85% full, plus about 21 tonnes of CO₂.
- **Fuel isn't most of the cost.** Air India's reported cost of about $455 million a year would need far more affected flights than the 100–150 a day that were affected. Most of the cost is cancelled routes, fuel stops and paying crews and planes for the extra hours.

**To be fair:** these are the *shortest possible* detours. Real planes must follow fixed air routes, so real detours are longer (airlines reported up to 3 extra hours). Still, the model matches what actually happened with the Washington route and the Vienna fuel stops.

## 12. The big airlines got bigger [v_market_concentration, v_share_shift, A15, A16]

**Who gained:** compared with its average for July–September 2025, IndiGo's share was 5.0 points lower in December. Air India (+2.6) and SpiceJet (+2.3) picked up most of those passengers. But by mid-2026, IndiGo was 1.7–2.8 points *higher* than before, and Air India was about 3 points lower.

**How lopsided the market is:** regulators use a "concentration score" (HHI) to measure this. You square each airline's share of passengers and add them up. 10,000 means one airline has everyone, and anything above 1,800 counts as highly concentrated.
- India's score was 3,759 in January 2023 and about 4,900 through 2025.
- It dipped to 4,475 in December 2025, then hit a **record 5,152 in July 2026**.
- The two biggest airline groups carry **90–92%** of all passengers.

**Why it matters:** the crisis was the other airlines' big chance, and it lasted about a month. India's domestic flying is now mostly a two-airline market. When the biggest one stumbles, the others can't take all the stranded passengers.

## 13. Being on time didn't guarantee profit [A18]

| Quarter | IndiGo's profit (₹ crore) | Share of IndiGo flights on time |
|---|---|---|
| Oct–Dec 2024 | 2,449 | 73.2% |
| Jul–Sep 2025 | −2,582 (loss) | 91.4% |
| **Oct–Dec 2025 (crisis)** | **549** | **71.9%** (3.90% cancelled) |
| Jan–Mar 2026 | −2,537 (loss) | 80.1% |
| Apr–Jun 2026 | −238 (loss) | 86.1% |
| Jul–Sep 2026 | −1,879 (loss) | 91.3% |

On-time numbers are averages of the months with a DGCA report.

- In the crisis quarter, profit fell 78% even though sales grew 6.2%. That fits with the cost of looking after stranded passengers and the disruption.
- But IndiGo also lost money in quarters when its flights ran very well (91% on time). In 2026, fuel prices rose sharply because of the Iran conflict.
- The company's results don't break costs down by cause, so I can't say exactly how much each one cost.

**In everyday terms:** running on time matters, but it isn't enough. Fuel prices and the rupee can wipe out the benefit, so you have to look at both.

---

## What I'd recommend

**For passengers:**
1. If you need to arrive on time, Akasa Air and IndiGo are the best right now (about 91% of flights on time, July–September 2026).
2. Leave extra time if you're changing flights in Mumbai.
3. Avoid SpiceJet when you can't afford to be late, until it cancels fewer than about 2 in 100 flights.

**For airlines:**
1. Check the on-time "normal range" every month. When a month falls outside it, check crew plans. In 2025 it gave a month's warning.
2. Plan crew for the strictest rules, not just today's. This crisis came from not having enough crew, not from a lack of passengers.
3. Track lost and delayed bags separately after any disruption. They take months longer to recover.
4. Compare complaints with other airlines, not just your own past. Complaints went up everywhere.

**For investors and regulators:**
1. Look at how the airline is running *and* its finances together. Good on-time numbers didn't protect profits in 2026.
2. Treat a lopsided market as a risk. With two airline groups carrying 9 out of 10 passengers, one airline's failure strands lakhs of people.

---

## Things to keep in mind

- **Missing months:** 18 of the 45 months have no report on DGCA's website, including January, March and April 2026. Passenger numbers still cover 41 months, because each report repeats the earlier months of that year. Other numbers (on time, cancellations, complaints) only cover the 27 months with a report. The `data_audit` table lists every month and which checks it passed (27 full, 14 partly filled in, 4 empty; all 136 checks pass). When the same number appears in two reports they always match, except once: DGCA later changed Air India's August 2023 seat-filling figure from 84.5% to 84.7%.
- **Air India Group:** Air India, Vistara and AIX Connect were separate airlines until late 2024. I count them together as one group. DGCA doesn't publish how many flights each airline runs, so I combine them using passenger numbers instead. It's a close estimate, not exact.
- **Airports covered:** DGCA covered 4 airports in 2023–2024, 6 in 2025 and 10 in 2026. I only compare airports that are covered in the same months.
- **The crisis phases** (before / build-up / crisis / after) are my own judgment. The exact dates are written in `src/load_all.py`.
- **The normal ranges** use months up to June 2025 (17 months for the big airlines). They also flag monsoon months, so a warning means "take a closer look".
- **The concentration score** treats merged airlines as one group, because that's how they compete. Quarterly on-time averages only use months with a DGCA report (1 to 3 per quarter).
- **What, not why:** the data shows what happened and when. It can't prove why, for example why people complained more.
