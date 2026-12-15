# Case study outline: Sinar Fajar personal color kiosk

**Type:** implementation case study, no pre-launch baseline. It shows what was built, how customers used it and what we learned. It does not claim the kiosk caused a change in sales.

**Working title:** *From walk-past to counter: a free color analysis as the opening line of a jewelry conversation*

**Research question:** Does a free, privacy-first color analysis on a mall-facing screen turn passing traffic into qualified jewelry conversations?

---

## How to read the numbers (put this near the start)

- Every figure covers one fixed pilot period (fill in: `YYYY-MM-DD` to `YYYY-MM-DD`, one store, Puri Mall).
- There is no "before" measurement, so results are described, not compared with a pre-kiosk period. Use "of those who…", "converted at", "observed". Avoid "increased", "caused", "drove".
- Every rate is shown with its count: "28% (11 of 40 sessions)".
- Prices are not tracked, so there are no revenue figures.
- Season, gold and face-shape guidance are styling conventions. The camera result is an estimate that the customer confirms by draping.

---

## 1. The challenge (½ page)

- Mall jewelry stores see heavy walk-past traffic but few conversations.
- Customers hesitate: they don't know which gold or style suits them, and asking feels like committing to buy.
- Staff have no natural opening line.

*Evidence:* staff interview quotes; mall footfall if management shares it (label it as context, not a baseline).

## 2. The approach (1 page)

The kiosk never sells. It gives something away, and the jewelry follows on the customer's own phone.

1. **Attract:** a landscape TV facing the walkway, with an idle loop of season visuals and a "FREE color analysis" offer.
2. **Analyse:** the camera narrows the 16 seasons to a shortlist on the kiosk itself; the customer confirms one by comparing color drapes.
3. **Hand off:** a QR code moves the result to the customer's phone. The kiosk never shows products.
4. **Discover:** the phone ranks the catalog by season, gold, face shape, style and occasion, with a short explanation for each piece.
5. **Talk:** the customer taps **Show staff** and turns the phone to a staff member, or asks to be contacted later on WhatsApp. No tickets or forms in the store.

*Visuals:* pitch screenshots 1–6 and a one-line flow diagram.

## 3. Design choices worth highlighting (1 page)

- **Privacy by design.** No photos or face measurements are stored. Only the season, palette, gold, estimated face shape and method version are kept. Reports carry no names; contact details exist only if the customer registers.
- **Rules decide, AI explains.** Recommendations are ranked by transparent rules that staff can explain. AI only writes the personal explanation, is fact-checked against the product data, and only runs when the customer asks on the phone.
- **Staff are part of the product, without extra admin.** The in-store signal comes from the customer's own tap, so measuring engagement never depends on staff logging tickets.
- **Measured end to end.** Each step from kiosk to the staff conversation is tracked, so drop-off is visible. Sales stay in the store's own system.

## 4. What happened (2–3 pages, the core)

### 4.1 The funnel

| Step | Metric | Source export |
|---|---|---|
| Attention | Kiosk sessions started | Customer sessions |
| Engagement | Sessions reaching a color result | Customer sessions: `Season`, `Result source` |
| Handoff | QR scanned | Customer sessions: `QR scanned` |
| Intent | Phone registered; recommendation clicks | Customer sessions: `Phone registered`, `Product clicks` |
| Conversation | Showed staff a piece (staff engagement rate), and how many of those staff confirmed | Customer sessions: `Shown to staff`, `Staff confirmed` |
| Follow-up | "Contact me later" requests and time to contact | Requests and outcomes |
| Satisfaction | 1–10 recommend score; color fit yes/no | Survey answers; Customer sessions |

Present it as a funnel chart with counts and step-to-step rates. Call out the biggest drop and discuss why.

### 4.2 Comparisons within the pilot (replace the missing baseline)

All from the **Customer sessions** export unless noted:

- **Week 1 vs. later weeks:** novelty fade, staff getting comfortable (`Date`).
- **Weekday vs. weekend, and time of day:** when the kiosk works best (`Weekday`, `Hour`).
- **Staff-assisted vs. self-started sessions** (`Staff assisted`).
- **Camera vs. draping agreement:** how often customers kept the camera's season (`Camera vs draping`). A finding in its own right.
- **Time to QR scan:** do people scan on the spot or later (`Minutes to QR scan`).
- **Follow-up speed:** how quickly staff contact customers who leave (Requests and outcomes: `Minutes to contact`).
- **Sales context:** if Sinar Fajar shares daily sales from its own system, set them beside daily staff engagement (context, not attribution).
- **Season, gold and face-shape mix:** which profiles appear, and whether outcomes differ.
- **Top products:** most clicked and most shown to staff (Product performance).

### 4.3 Customer voice

- Distribution of the 1–10 recommend score (report it as a distribution and an average; only call it NPS if the sample is large enough, and say so).
- Color fit yes/no rate.
- 3–5 short quotes collected by staff, with permission.

### 4.4 Staff voice

Short interviews with 2–3 staff at the end of the pilot:

- Did the kiosk start conversations you would not otherwise have had?
- Were the phone picks useful in the conversation?
- What got in the way?

## 5. What we learned (1 page)

Include what did not work. Prompts:

- Where did the funnel leak most, and what would fix it?
- Did lighting, camera placement or the idle loop affect usage?
- How did staff actually use the follow-up queue, and did they remember to confirm Show staff cards?
- What would we change before the next store?

## 6. What's next (½ page)

Turn the missing baseline into the next step:

- A proper comparison in the next rollout: a before/after period, or one store with the kiosk against a similar store without.
- More categories (rings, bracelets) so the phone shows more than two picks.
- Automatic WhatsApp follow-up through a business provider.

---

## Data collection checklist

**Before the pilot**
- [ ] Separate development data from the live database, so test sessions do not mix into the numbers.
- [ ] Agree the pilot period and freeze the method versions shown in the exports.
- [ ] Ask mall management for daily footfall (context only).
- [ ] Optional: staff tally of conversations for 2–3 normal days.
- [ ] Get Sinar Fajar's written permission to publish their name and figures (or agree to percentages only).

**During the pilot**
- [ ] Staff mark each follow-up as contacted.
- [ ] Note anything unusual by date (promotions, holidays, kiosk downtime) so dips can be explained.
- [ ] Collect customer quotes with permission.

**At the end**
- [ ] Download the exports for the full pilot period (Dashboard → Exports and logs; up to 92 days per download).
- [ ] Interview staff.
- [ ] Remove any remaining test sessions before analysis (for example, kiosks with test labels in the `Kiosk` column).

## Exports available

All are CSV files from **Dashboard → Exports and logs** for the selected dates and store. Times are store-local (WIB). The row-level exports use the pseudonymous session id and never include names, emails or phone numbers.

| Export | One row per | Use it for |
|---|---|---|
| Customer sessions | Kiosk visit | The funnel, comparisons within the pilot, season and face-shape mix |
| Event log | Tracked event | Detailed timing and drop-off points |
| Requests and outcomes | "Contact me later" follow-up | Time to contact |
| Survey answers | Answer | Recommend score and ratings |
| All KPI metrics | Metric | Headline numbers with numerators and denominators |
| Daily counts | Day | Trend charts |
| Product performance | Product | Top products |
| Recommendation log | Recommended item | Rank position vs. clicks |
| Button and control usage | Control | Which buttons people actually use |
| Data quality checks | Check | Coverage notes for the method section |

Join the files on `Session`. Brand, category and campaign filters apply only to the summary exports.
