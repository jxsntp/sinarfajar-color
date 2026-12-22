# Decision record

## 2026-11-25 — Experience-first kiosk and mobile discovery

Adopt the v2 journey for the Puri Mall pilot. The kiosk delivers a complete color result and a voluntary QR handoff. Personalized SKU ranking belongs to explicit, authorized mobile activation. This supersedes the earlier kiosk-ranking direction identified in the v2 plan and lets customers finish the kiosk experience independently of inference availability.

The kiosk and report use separate credentials so a shared device can reset immediately after handoff. Passive report requests must incur zero customer inference calls. Measure the physical-to-digital handoff, mobile recommendation clicks and verified sales independently because each has a different eligible population. Sources: [project context](PROJECT_CONTEXT.md) and [development plan](Sinar_Fajar_Development_Plan_v2.md).

## 2026-11-26 — Bounded ranking and durable activation

Use PostgreSQL hard filters and a stable SKU order to bound retrieval to 24 eligible products. Return up to five ranked items. Both engines use the same candidates. Deterministic scores combine configurable preferences and diversity, with SKU as the final tie-breaker. The provider can compose explanations from verified candidate-specific styling statements. This limits unsupported product claims and preserves authoritative product facts.

Keep request keys and run fingerprints independent. A repeated request key binds to its original preferences. Equivalent new keys reuse the completed run for the same catalog and strategy revision. Fresh stock and prices are checked on every display. Expired pending work can fall back to rules without issuing a second ambiguous paid call.

## Phase 3 — Optional camera and manual guidance

Use native browser camera and canvas processing to check lighting within a guided face region and support a gray reference. Keep the interpretation manual pending specialist validation. Record coarse quality and the consent reference. Use separate kiosk and mobile experiment names. Later customer contact uses a separate queue and cannot create an immediate in-store request.

## 2026-11-27 — Photo-only catalog for registered camera trials

The initial catalog contains photos. Keep staff-approved visual metadata separate from Product and Inventory, which require commercial evidence. A staff action may use OpenRouter for offline catalog enrichment. This is distinct from customer inference, which continues to require explicit mobile activation. Customer photos and registration details stay outside OpenRouter. Use store-scoped approved photos for the existing local camera trial. The phone can show one visual recommendation per category without implying price, purity, or availability. Keep the photo trial outside the commercial ranking experiment.

## Phase 4 — Store-scoped fulfillment and sales evidence

Reuse mobile inquiry and try-on IDs for fulfillment. Preserve the staff claim and first acknowledgment time in the source record. Distinguish a request, a staff scan and a customer confirmation in analytics. Keep later email follow-up separate from the immediate store queue.

Use a provider-independent POS contract and preserve the original receipt with an append-only adjustment ledger. A scanned cashier code binds the sale to the originating store and session. A valid sale can remain unlinked when a cashier code cannot be resolved. Mock and CSV sources remain identifiable for reconciliation.

## Phase 5 — Cohorts and comparison evidence

Anchor executive reporting to the original kiosk session in Jakarta time and retain early funnel denominators under product filters. Use observed, independently approved CSV receipts for management sales evidence. A provider charge, missing visitor count or unmatched receipt keeps the relevant uncertainty visible. Store attribution and incremental contribution are separate measures.

Freeze the prespecified primary outcome, minimum sample, follow-up window and mobile ranking configuration for each experiment. Report original assignment and actual strategy independently. Use Wilson-based risk-difference intervals and keep small-sample results descriptive. Preserve immutable prompt versions and compare them on a recorded reviewed synthetic case.


## Phase 6 release controls

- Apply database-backed fixed-window limits and one-time signed scheduler nonces across instances. Use the trusted Vercel source header only at Vercel and a shared bucket elsewhere. Hosted reverse-proxy attribution needs verification before trusting a client IP field.
- Retain the authoritative sale and cost ledgers on erasure and remove customer links. Preserve phone authorization after ordinary kiosk reset. A deliberate report deletion independently invalidates the report and clears related browser outbox entries when available.
- Enforce hosted inventory recency and recheck availability while mobile results remain visible. Drop the display on offline status or failed verification. Use authoritative catalog values and disable paid hosted inference until specifically configured and approved.
- Treat local build, mocked AI, Edge UAT and synthetic restore as engineering evidence. Hold hosted acceptance, physical operating checks, monitoring delivery and scheduled production jobs behind the client and owner release gates.

## Phase 3 color evidence and release

Use guided fixed palettes with revisioned swatch snapshots. Ship synthetic display colors as fixtures in development and UAT, and keep the public automatic method list empty pending qualified specialist and representative held-out review. Use approved product evidence for styling explanations and a distinct explicit gold-preference tier. The local research scorer and chart workflow run outside retail analytics.


## Local computer vision palette trial

Use the existing browser capture worker to offer a camera-generated palette during manual kiosk sessions on a loopback host in development. The trial assumes sRGB/D65 and uses the provisional facial lightness contrast scorer. Swatches stay in the current session. Blinded research and approved automatic modes keep their existing station and report contracts.


## Camera snapshot, private report and registration

The local development flow shows the top three camera-generated shades and one suggested metal on the kiosk, then issues a QR for the detailed report. The phone asks for name, email and phone number before the visitor explicitly requests recommendations. The QR report remains account-free, and the registration step does not grant marketing consent. The camera trial uses a provisional two-color harmony score and display metal samples. Hosted automatic results still require the v2 validation review.

## 2026-11-27 — Experimental camera trial on hosted kiosks

Offer the same experimental styling trial on the configured HTTPS origin after an enrolled manual kiosk starts a session. Use the same eligibility check when issuing the QR report. The browser processes the capture and the report stores the ranked swatches and suggested metal. The consent screen describes the trial, and the manual draping option remains available. Validated automatic mode still requires specialist, hardware, and held-out review.

## 2026-11-27 — Robust camera regions and gray-card balancing

Measure skin color from the cheeks and optional forehead with trimmed medians. Keep the brow-adjacent strip for contrast only. Use the darkest half of brow pixels for brow lightness. This departs from the mean brow lightness in Porcheron et al. (2017) to reduce dilution from skin between hairs, so it is a versioned kiosk design choice that the study must evaluate. Correct each frame's chromaticity from an in-frame neutral card with a Bradford adaptation when the card is present or required. Derived skin features stay on the station. The measurement change bumps the contrast and trial method revisions. Tone thresholds remain fixtures, and the public automatic method list stays empty.

## 2026-11-27 — Customer-chosen color style

Offer an optional style direction of all styles, feminine or masculine on the kiosk. The customer chooses it. The camera never infers gender or style. The tone group and skin-harmony ranking are unchanged, and the choice only limits which swatch set is ranked and shown. Register the additions as `sf-drapes-fixture-v2`, which keeps every `sf-drapes-fixture-v1` swatch ID and display value so existing reports, catalog references and study plans remain valid. Store the choice in `ColorAnalysis.colorStyle` and measure the style mix from saved analyses rather than a separate event, because kiosk events carry no payload. Feminine and masculine are cultural style conventions with illustrative display colors pending physical swatch measurement.


## 2026-11-27 — Descriptive face measurements for research

Measure face proportions, jaw and chin shape, the middle and lower facial thirds, eye proportions, brow arch, lip size and lip-to-skin contrast from the existing landmarks and pixels. Use the landmark model's expression scores to keep only neutral frames for these measurements. Show them in the localhost trial readout and accept approved values in the study input. Do not derive face-shape labels or jewelry rules until repeat captures show which measurements are stable and expert labels or preference studies show what they predict. The upper facial third, iris color and hair color wait for hair segmentation, higher-resolution capture and station calibration.

## 2026-11-27 — Station chart calibration workflow

Commission each station camera from a ColorChecker Classic on an administrator page that runs on the kiosk. The page fits the existing first-order transform on 18 patches, checks six held-out patches including light skin with CIEDE2000, and outputs a `COLOR_STATIONS` entry without storing anything. The held-out targets of 3 mean and 6 max are provisional until the hardware review. A current `manual` entry supplies the localhost camera trial's calibration, so the trial no longer depends on assumed sRGB when a station is calibrated. On-screen swatches and metal samples are always converted as sRGB, because the camera calibration describes the camera, not the display.

## 2026-11-28 — The comparison judges the effect on the face, not taste

Professional draping judges what a color does to the face, and the analyst narrows by dimension rather than testing every color. The kiosk now asks that question only where someone can see the face (the camera preview, or staff with physical drapes) and labels the unassisted, camera-free path as a preference. The comparisons run metal, depth, clarity, then the leaders. The camera trial proposes and the comparison confirms or overrules it; the outcome is stored as `engineCheck` so later studies can measure how often the engine agrees with the eye. Neither the engine's rule nor seasonal analysis itself is validated, so the result remains guidance.

## 2026-12-04 — The kiosk is camera to 16-season result

At the project owner's direction, the kiosk now offers only the camera analysis and shows a 16-season result directly. This supersedes the earlier rules that automated classification stays disabled until validated and that the kiosk offers a manual comparison. The result is labeled a camera estimate, the classifier and its constants are versioned (`season-16-v1`), and the measurement JSON is available to staff so results can be reviewed. When the camera cannot be opened or a reading is unstable, the customer can retry or end the session. The 16 seasons follow the tint/tone/shade model (pure, light, soft, deep for each season) so every season has the same four variants. The result still never shows products on the kiosk; jewelry discovery stays on the phone after registration.

## 2026-12-09 — The camera shortlists seasons and the customer confirms one by draping

Customers reported that their camera season's colors did not suit them. Of the first 15 live results, 13 were cool seasons, mostly Deep Summer and Dark Winter. Published work suggests a camera cannot reliably name one of 16 seasons: the best four-season classifiers are right about 55–70% of the time (Deep Armocromia, Lumina), and uncalibrated phone cameras miss skin color by about 7–8 ΔE. At the project owner's direction, this changes the 2026-12-04 flow:

- **Shortlist, then confirm.** The camera places the face on the three season axes. The kiosk then shows the live face twice, each side framed by one season's colors, three times: the nearest warm season against the nearest cool season, then the nearest seasons of the chosen temperature against each other. The customer's choice is the result. "They look the same" keeps the camera's order. If the camera cannot reopen, the camera's season is shown, labeled as unconfirmed.
- **Agreement is recorded.** The report stores whether the customer kept the camera's season (`engineCheck`: `confirmed`, `split` for the same temperature, `overruled` for the other temperature), so the camera can be measured.
- **Gray card.** The gray card is optional (11 December 2026): a frame with a readable card in the reference square is white-balanced against it, and a frame without one uses the camera's own white balance. It is required only when the station's calibration was made with one (`whiteReference`). Requiring it everywhere rejected every frame on kiosks without a card. Faces may be as narrow as a sixth of the frame, and a face that is too far away or tilted now gets its own message instead of "unstable". The camera keeps its own automatic exposure and white balance: switching webcams to manual exposure darkened the picture on Windows (9 December 2026), and the gray card corrects the color cast of each frame.
- **Hair and eyes.** Iris and hair lightness, where measurable, join skin and brow in the depth and clarity axes. A light head covering leaves hair unmeasured; a dark one cannot be told from dark hair.
- **Feedback.** The kiosk result and phone report ask "Do these colors suit you?" (`color_fit_yes`, `color_fit_no`).

The method is `season-16-v2`. Its scale constants, including the new hair and iris midpoints, are still starting values and need fitting on analyst-labeled customers.

## 2026-12-04 — Development and tests use the hosted Supabase project

At the project owner's direction, the local Docker stack (PostgreSQL, Auth and Storage) is removed. Development, integration and browser tests, and CI all use the hosted Supabase project `djokaatxnkrbqonvjpvk`. This replaces the isolated loopback fixture and departs from strict development/UAT/production separation, which the owner accepted. Consequences:

- Test runs add uniquely named synthetic records (devices, sessions, products, events, `@example.test` staff accounts) to that project and its analytics. Tests never delete or overwrite existing data.
- Hosted Auth requires email confirmation, so tests and the seed create confirmed identities with the server-only `SUPABASE_SECRET_KEY` through the Auth admin API rather than weakening sign-up settings.
- Migrations are applied by hand after review (`npm run db:migrate`); CI only checks their status.
- Before real customer data is collected, a separate production project, or a separate test project, restores the separation.

## 2026-12-10 — The QR is issued after the customer accepts their season

The kiosk shows a snapshot of the confirmed season (name, palette, metal) and asks whether the colors suit the customer before it issues the report. "Not really" offers one more comparison without the rejected season, or keeps the result; a second "not really" still issues the report. The QR therefore opens the season the customer accepted, and the phone holds the full report: colors to avoid and the jewelry recommendations. Every fit answer is still recorded, and the latest one counts.

## 2026-12-10 — Interface controls are measured by a fixed slug

Kiosk and phone controls marked `data-track` send one `ui_interaction` event per press with the control's slug in `InteractionEvent.target`. No typed text, label, screen position or extra cookie is recorded; events ride the existing session-scoped, offline-tolerant outbox. The dashboard ranks controls by presses and sessions.

## 2026-12-11 — Product styling attributes live on the product, and the engine judges fit

Product specifications and styling attributes (Jenis, Bentuk, Tampilan, Arah bentuk, Batu, Permukaan, Kesan, Acara) are columns on `Product`, with standard keys and Indonesian labels in `src/domains/catalog/attributes.ts`. Staff describe only the piece; they never enter compatibility with face shape, undertone or season. The recommendation engine derives fit at ranking time (`src/domains/recommendations/style-fit.ts`): high-contrast, clear seasons favor bold pieces and stones, light and muted seasons favor fine pieces and soft finishes, with a weight (`season`, default 2) below the customer's explicit choices. Face shape is not measured yet, so Arah bentuk is recorded but not used. Unknown specifications (purity, material, size, weight, price) stay empty rather than estimated. Since 2026-12-12 every active product can be recommended, priced or not.

## 2026-12-11 — The kiosk targets a portrait TV and opens with a curiosity hook

- **Portrait screen.** On a portrait screen wider than 900 px, the kiosk sizes its type from the screen width (`html { font-size: 2.2vw }`), fills the screen without page scrolling, and puts the picture first: the attract mirror, the season wheel or the camera mirror on top, words and buttons below. A 1080×1920 and a 2160×3840 TV render alike. Landscape screens keep the two-column layout.
- **Attract screen.** The hero asks "Anda musim yang mana?" and cycles a draped silhouette through the 16 seasons ("Apakah Anda seorang Deep Autumn?"). It appeals to identity and curiosity without claiming a result, and lists only facts about the flow (about 2 minutes, no photo kept, full report on the phone). The camera stays off until the privacy step, so the attract screen never shows a live face. The headline is large and short; instead of an explanatory paragraph, three icons say what the right season does (glowing skin, lively eyes, shining jewelry), because passers-by do not read sentences on a TV.
- **Camera mirror.** The portrait camera preview is a tall 4:5 crop. The gray card square is positioned from the real video and preview sizes, mirrored like the preview; it was previously drawn on the wrong side of the mirrored image. When the crop hides the card region the square and its tip are not shown, and a station that requires the card shows the whole frame instead.

## 2026-12-12 — Staff sessions refresh instead of ending after an hour

- **Problem.** Sign-in stored only the Supabase access token, which expires after about an hour, and never refreshed it. Staff were sent back to `/login` mid-shift, and saves from an already open admin page failed with 401.
- **Decision.** Sign-in also stores the refresh token in an HTTP-only cookie. Both cookies last 12 hours. `src/proxy.ts` exchanges the refresh token at Supabase Auth when the access token is missing or has under two minutes left, and updates the request so the same page load sees the new token. A refused refresh clears both cookies and the page redirects to sign-in. Authorization is unchanged: every protected request still verifies the token with Supabase Auth and checks the membership. Requests without the refresh cookie, such as kiosk and mobile report traffic, pass through untouched.

## 2026-12-12 — Dashboard follows the project-context scorecard; customers are viewable; catalog is the client SKUs

- **Dashboard.** The management dashboard opens with the pilot KPI scorecard and targets from PROJECT_CONTEXT section 8, then the kiosk → phone → store journey, the daily trend, recent customers and the catalog. The full metric table, experiments, data quality, control usage and CSV exports remain below. Secondary filters moved under "More filters".
- **Customer details.** Staff who serve customers (platform admin, organization admin, store manager) see the name, email and phone a customer registered on their phone; marketing analysts see them masked. Viewing is audited without storing the customer's identity. Registration is not marketing consent; the page says so and shows the separate opt-in.
- **Catalog.** The 24 client SKUs (E01–E15, N01–N09, `prisma/sample-products`) are the active hosted-dev catalog. The four seeded `DEMO-` products were archived (not deleted) by a direct update, without a catalog audit row because no staff member made the change. Their past analytics remain and are labeled "(archived)". The client SKUs have no price or stock; see the next entry.

## 2026-12-12 — Phone recommendations come from the catalog, without stock or price

- **Client direction.** The workflow is product recommendation only. Gold jewelry prices change with the daily gold rate, so the catalog holds no prices, and stock is handled by staff in the store.
- **Decision.** Every active (non-archived) catalog product is eligible for phone recommendations in every store. Stock, price, stock age and the customer's budget no longer filter candidates (`ProductCatalogService.eligible` reads `Product`, not `Inventory`). The phone shows no price and no "available at this store" line, and no longer asks for a budget. Live re-checks while a result is open still withdraw a product that has been archived. Inventory and prices stay in the schema for the POS and sales features; the database did not change.
- **Supersedes** PROJECT_CONTEXT section 3, stage B step 5 ("validate ... availability, current price") and the earlier rule that a product without a price is listed but not recommended. SKU and specifications are still validated before display.

## 2026-12-12 — Kiosk in English, free-analysis hero, countdown, three golds and a recommend score

- **Language.** The kiosk always renders in English (`src/app/(experience)/kiosk/page.tsx` sets `en-US`), whatever the organization's locale. The phone report keeps the organization's locale (Indonesian for Sinar Fajar).
- **Hero.** The headline is "FREE Color Analysis" with the fine print "No minimum purchase :)". The "Personal Color Analysis" eyebrow is gone from the hero only. The start button reads "Find My True Season". The attract figure is a friendlier person (chin-length bob, smile, gold studs) that still reads as unisex.
- **Consent.** The privacy screen's button is "Yes, I understand"; tapping it records the same camera consent as before.
- **Camera.** Tapping "Analyze my colors" starts a 3-second countdown that says "Sit still. Focus on the camera dot and don't move." A pulsing dot at the top of the mirror marks where to look. Frames are taken only after the countdown.
- **Gold.** The result lists yellow, rose and white gold, best first (`metalOrder` in `seasons.ts`). Rose gold is second unless it is the best; a rose-gold season's warmth decides between yellow and white. The stored `gold` stays the single best metal.
- **Survey.** After the "Do these colors suit you?" answer (unchanged, still gates the QR), the kiosk asks "How likely are you to recommend Sinar Fajar to other people?" on a 1–10 scale. The answer is stored as `Feedback` with subject `recommend` via `POST /api/kiosk/feedback`; a second answer replaces the first. It does not gate the QR.
- **One screen.** Every kiosk step fits the screen without scrolling on portrait TVs and on landscape screens wider than 900px (checked at 1080×1920, 1920×1080, 1440×900 and 1366×768).

## 2026-12-12 — Prisma join loading for the heaviest reads

- **Problem.** From a developer laptop each query to the Tokyo database takes 250–500 ms. Prisma's default loads every relation with its own query, so the customer detail page (about fifteen relations) took about 20 round trips, and the dashboard report and customer list several each.
- **Decision.** Enable the `relationJoins` preview feature and use `relationLoadStrategy: "join"` on the customer detail query, the customer list query and the analytics report's session query. Each now loads in one round trip. Measured locally: customer detail 6.6 s → 1.0 s, customer list 2.8 s → 0.8 s, analytics report 5.3 s → 2.8 s, dashboard data 6.7 s → 3.1 s. The deployed site runs in the same region as the database (`hnd1`), so its gain is smaller in absolute terms.
- **Risk.** `relationJoins` is a Prisma preview feature. It is used only where it was measured; other queries keep the default strategy. No schema or data change.

## 2026-12-12 — The camera guide follows the face

- The camera step's outline was a fixed oval cut into the mirror; on the tall 4:5 mirror it stretched into a narrow egg that did not match any face.
- A small worker (`face-track.worker.ts`) now runs MediaPipe's face landmarker on a 320px copy of the preview about eight times a second and returns the face's bounds. The outline moves to the face (widened slightly to include the forehead), dashed while it follows and solid gold once the face is centered and a good size. Tracking pauses while frames are measured and stops when the step ends.
- Before a face is found, or if the tracker cannot load, the outline is a face-proportioned (3:4) oval in the middle of the mirror.
- Frames used for tracking stay on the device, are never stored or sent, and do not feed the color measurement.

## 2026-12-12 — A shorter dashboard, with the detail as CSV exports, and archived products hidden

- **Dashboard keeps:** filters, the pilot KPI scorecard, the customer journey, the daily trend chart, recent customers, and the top 10 products of the current catalog.
- **Moved to "Exports and logs" (CSV):** all KPI metrics (the old funnel and marketing table), daily counts, product performance, the recommendation log (CTR by run, SKU, rank and strategy), button and control usage, experiments and data quality checks. The export route gains `daily` and `controls` sections, and files are named `sinar-fajar-<section>-<from>-to-<to>.csv`.
- **Removed from the dashboard:** the catalog gallery (the catalog lives in Administration), brand and category tables, preferred gold and budget distribution (no prices), and the stock, sales and catalog counts. The page no longer loads stock, sales or control usage, so it is faster (about 12 s → 4 s from a laptop).
- **Old products:** the four `DEMO-` products and the journey test necklace stay archived, not deleted, because 95 events, 26 recommendations, 13 inquiries and 3 try-ons refer to them. They are hidden from the dashboard and from Administration → catalog, which offers "Lihat produk yang diarsipkan" to see and restore them. Their history remains in the exports.

## 2026-12-12 — Remove low-value staff pages and the station calibration studio

- **Removed pages:** Store operations and reconciliation (`/staff/sales`), Approved data and financial evaluation (`/dashboard/inputs`) and Calibrate a station camera (`/admin/calibration`), with their links. The pilot is now about product recommendation only, so sales reconciliation and financial inputs are noise for staff.
- **Kept on the server:** the POS, reconciliation, alerts and analytics-input APIs and their domain logic stay, so cashier-code linking in the staff queue, n8n or POS automation and the KPI calculations keep working. They can be removed later if the pilot confirms they are unused.
- **Calibration:** the studio and the chart-fitting module (`domains/color-analysis/chart.ts`) are removed. Kiosks run on the camera's automatic settings with the assumed sRGB/D65 calibration; a station entry in `COLOR_STATIONS` is still honoured if one already exists.

## 2026-12-13 — One staff check per page load, in one round trip

- `currentStaff` is wrapped in React `cache()`, so a staff layout and its page share one identity check per request instead of repeating it.
- The role lookup (organization membership and platform-admin flag) runs in parallel with Supabase's `getUser`, keyed by the user id the token *claims*. The result is used only when Supabase confirms the same user; otherwise the lookup is repeated for the verified id. A forged token still gets 401 (covered in `foundation.test.ts`).
- The dashboard runs the analytics report alongside its other loads instead of after them.
- Measured on the laptop dev server against Tokyo: admin catalog about 3.0 s → 1.3–1.8 s, dashboard about 4 s → 3.1–3.4 s (now bounded by the report query), sign-in about 6 s → 3–3.5 s when warm.

## 2026-12-13 — Rules decide recommendations; AI only explains them

- **Ranking:** the rules engine decides every phone recommendation, for catalog and photo picks alike. The organization's `strategy: "openrouter"` setting and the `mobile-ranking` experiment no longer change who ranks, and no new AI-ranking arms are assigned. Reason: with 24 SKUs and structured inputs (season, palette, gold order, style, occasion), rules are as good, free, instant and explainable, and the AI's output was already constrained to almost the rules' result.
- **AI explanations:** after the rules pick up to 5 pieces, one OpenRouter call writes a one- or two-sentence explanation per piece in the organization's language, from the customer's season, best colors and gold order and the piece's catalog facts. No customer contact data, prices or session identifiers are sent; `data_collection: deny` and a single named provider are required.
- **Fact check (`domains/recommendations/explanations.ts`):** an explanation is shown only if it has no digits, no price, discount, stock, guarantee or certificate words, no link, no other gold color than the piece's, no stone the catalog does not list, and does not name another chosen piece; 20–240 characters on one line. Any piece that fails, and every piece when the call fails, times out or exceeds the daily or per-run budget, keeps its rule-based reason.
- **Model:** `upstage/solar-mini-4-5` on Upstage (about $0.00003 per customer at Dec 2026 prices), the cheapest OpenRouter model with strict JSON output served by its maker. The free router (`openrouter/free`) is excluded because it picks random free models that may log prompts. The model and provider are settings (`OPENROUTER_EXPLAIN_MODEL`, `OPENROUTER_EXPLAIN_PROVIDER`, `ENABLE_AI_EXPLANATIONS`), so switching is a configuration change. Its Indonesian quality is untested until an OpenRouter key is configured.
- **Recording:** explanations are stored with the run's ranking snapshot (no schema change). The run records the model, provider, tokens and cost; failures are recorded as `explanation_<category>` and a `recommendation_explanation_fallback` event, and do not count as recommendation fallbacks.

## 2026-12-13 — Estimated face shape guides earrings and necklaces

This supersedes the 2026-11-27 rule that no face-shape label or jewelry rule is derived from the face measurements, at the project owner's request.

- **Estimate (`src/domains/color-analysis/face-shape.ts`, method `face-shape-v1`):** the kiosk camera's existing face proportions (length to cheekbone width, jaw, forehead and chin widths, jaw angle), taken as medians over at least 5 neutral, steady frames, give one of oval, round, square, heart or long. The thresholds are centered on MediaPipe's canonical face mesh measured with the kiosk's own `faceGeometry` (length/width 1.15, jaw 0.78, forehead 0.82, chin 0.30, jaw angle 132°), which reads as oval; the other shapes are clear departures. If shifting any measurement by its frame-to-frame spread would change the shape, no shape is given. These thresholds are provisional and are to be checked against staff judgement in UAT.
- **Privacy:** only the label and method version leave the kiosk and are stored with the camera result (`paletteSnapshot.face`). No measurements or images are kept. The camera notice now says the report keeps an estimated face shape, so its version is `camera-local-v2`.
- **Rule (`src/domains/recommendations/face-fit.ts`):** the usual stylist rule of balance on the product's standard attributes (jenis, bentuk, arah bentuk). Round faces favor vertical pieces, drops and pendants; long faces favor horizontal pieces, studs, hoops and collars; square faces favor curved shapes; heart faces favor teardrops and drops; oval faces get no adjustment. Rings and bracelets are unaffected. Weight `face`, default 2, equal to season fit and below style and occasion. The best reason line explains it ("Its long, vertical line balances the soft width of your face.").
- **Customer view:** the phone report says "Estimated face shape from the camera: …" and that it is used to pick earrings and necklaces. AI explanations may mention the shape only as an estimate.
- **Caveats:** face-shape jewelry rules are a stylist convention, not a measured outcome, and a single front-facing webcam reading is approximate (hair over the forehead and head turn shift it).

## 2026-12-14 — In-store requests do not require recorded stock

Context: recommendations stopped using stock and price on 2026-12-12, but phone inquiries and try-on requests still required verified stock at the session's store, so every in-store "ask staff" and try-on request failed with `product_unavailable` while no stock is recorded.

Decision: a phone inquiry or try-on only requires that the product was in the customer's completed recommendation run and is not archived. Staff confirm availability in person. The 2-hour in-store window and the later-contact email rule are unchanged.

Consequence: staff can receive requests for pieces that are not on hand; the card still shows the cabinet location when one is recorded.

## 2026-12-14 — The store TV is landscape; the SF sunburst is the logo

Supersedes the screen target in "2026-12-11 — The kiosk targets a portrait TV": the large screen will be mounted landscape. The portrait layout stays for any portrait screen.

- **Landscape TV first.** On landscape screens wider than 900 px the kiosk sizes type from the screen height with no upper cap (`font-size: max(13px, 2.05vh)`; `1.85vh` on screens 800 px tall or less), so a 1920×1080 and a 4K TV at 1x render alike. The logo and the QR code are larger than in the laptop layout (QR `34vh`). Every step fits one screen without scrolling at 1920×1080, 1366×768, 1280×720 and 1080×1920.
- **Logo.** The client's SF sunburst mark (`public/brand/sinar-fajar-mark.webp`, trimmed with a transparent background) appears beside the "Sinar Fajar Signature" wordmark on the kiosk and phone pages, beside the name in the staff header and on the sign-in page, and as the browser icon (`src/app/icon.png`). It is configured per organization (`markFor` in `branding.ts`), so other clients keep their own branding.

## 2026-12-14 — Logo only, and no platform name in visible text

- Customer and staff pages show the SF sunburst mark alone, with no "Sinar Fajar" or "Signature" text beside it. The mark's alt text carries the name for screen readers. Organizations without a mark still show their name.
- No visible text names "Inaura Retail Intelligence". Every page carries `author`, `creator` and `publisher` metadata of "Inaura Research Labs" (`src/app/layout.tsx`). Internal identifiers (cookie names, signing headers) are unchanged.

## 2026-12-14 — Remove the AI laboratory, A/B experiments, POS sales matching and store alerts

**Decision:** With rules deciding every ranking, the AI laboratory (prompt versions, reviewed cases, model comparisons) and the A/B experiment setup had nothing left to test, so both are removed. The explanation model stays an environment setting (`OPENROUTER_EXPLAIN_MODEL`, `OPENROUTER_EXPLAIN_PROVIDER`). Prices and stock are not tracked, so POS sales ingestion, the phone's cashier code, the cashier QR link and sales reconciliation are removed too. In their place, staff record each completed in-store request's outcome in the staff queue: **Bought it** (a price-free `staff` sale linked to the session) or **Didn't buy** (an event). Store alerts are removed: their n8n delivery was never turned on, and the queue already shows every open request with its wait time. The internal job now only runs retention.

**Consequences:** Revenue and average transaction value KPIs are gone; purchase and try-on-to-purchase conversion come from staff-recorded outcomes. Scanning a product to confirm a try-on no longer needs store stock (it used to fail with `inventory_discrepancy` for every SKU). The database tables (`Experiment`, `ExperimentAssignment`, `EvaluationCase`, `EvaluationResult`, `OperationalAlert`, `SaleAdjustment`) are kept and no longer written; dropping them would need a migration and explicit approval.

## 2026-12-15 — WhatsApp follow-up, staff assist view and the TV idle loop

- **WhatsApp follow-up:** "Request a follow-up later" offers WhatsApp to registered customers and uses the phone number they registered with. The inquiry is stored with status `contact_whatsapp` and no email. Staff get a **Message on WhatsApp** click-to-chat link (`wa.me`, Indonesian `08…` numbers become `628…`) with a prefilled greeting. Nothing is sent automatically: an automated WhatsApp sender (n8n with a WhatsApp Business provider) can be added later. No schema change.
- **Staff assist view (`/staff/assist`):** staff scan the QR on the customer's phone, or paste the report link, and see the customer's first name, season, palette, best gold, estimated face shape and current jewelry picks. It is a staff-authenticated POST, so the report link never appears in a URL. It does not open the report as the customer: no QR handoff is recorded, nothing is ranked and OpenRouter is never called. Store associates only see reports from their own store. Each view writes an `assist_report_viewed` privacy audit with the staff member's ID.
- **TV idle loop:** after 45 seconds with nobody touching the kiosk's start screen, full-screen scenes rotate every 7 seconds: a season with its colors, the three benefits, and the free offer. Any touch returns to the start screen without starting a session. With reduced motion only the offer scene shows.
- **Phone:** catalog gold tags show in the customer's language (`yellow` → "Emas kuning"); the registration heading switches to "Jelajahi perhiasan" right after registering; jewelry categories with no picks are hidden, so rings and bracelets appear once the catalog has them.

## 2026-12-15: Row-level exports for analysis

The dashboard adds four row-level CSV exports (customer sessions, event log, requests and outcomes, survey answers) so a pilot can be analysed outside the app, for example for the case study in `docs/CASE_STUDY.md`. Rows use the pseudonymous session id and never carry names, emails or phone numbers; contact details stay in the customer view. Times are store-local (WIB). The case study is framed as an implementation study without a pre-launch baseline.

## 2026-12-15: In-store help without tickets

The customer is standing in the store, so in-store help no longer goes through a ticket. Customers see their jewelry picks without registering. Each piece has a **Show staff** button that opens a full-screen card (photo, name, SKU) to turn toward a staff member; that tap (`staff_card_shown`) is the in-store engagement signal, and staff do nothing in the app. This keeps the engagement KPI independent of staff cooperation. Phone in-store inquiries, try-on requests, staff try-on scans and the "Bought it / Didn't buy" outcomes are removed: sales are logged by the store's own system. The staff queue keeps only "contact me later" follow-ups, marked contacted in one tap with no claiming. Registration is only needed for a WhatsApp follow-up and works on any saved result. KPIs: "Staff engagement" (completed analyses with a Show staff tap) replaces the inquiry, try-on and purchase rates. The old tables stay in place, unwritten.

## 2026-12-15: Remove unused features and their tables; staff confirm, lighting check and gold on the card

At the project owner's direction:

- **Removed:** the staff assist view (`/staff/assist`), the phone's experience and recommendation-relevance ratings, and the photo-catalog trial recommendations (admin photo editor, vision tagging, photo picks). Satisfaction is now the kiosk's 1–10 recommend answer (target ≥8.5) and "Colors suit me" (≥85%) replaces relevance on the scorecard.
- **Tables dropped:** the tables of removed features (POS sales, store alerts, A/B experiments, the AI laboratory, model configs, try-ons, the photo catalog) and three unused `RecommendationRun` columns, in migration `202612150018_drop_unused_features`. The rows (20 photos, 15 try-ons, 6 sales, 1 experiment) were exported to the git-ignored `backups/` folder first. This supersedes "kept and no longer written" in the 2026-12-14 and 2026-12-15 entries. `PromptVersion` stays.
- **Staff confirmation:** a staff member triple-taps the Show staff card on the customer's phone to confirm the conversation (`staff_card_confirmed`, once per piece, only after `staff_card_shown`). A single tap does nothing, so customers do not confirm by accident. "Staff engagement" stays the customer-side KPI; "Staff confirmation rate" is a secondary quality check.
- **Lighting check:** the face tracker judges the middle of the face. Washed-out skin (bright) or an underlit face (dark) holds the Analyze button with "too much light" or "turn toward the light". The dark threshold is set low enough that deep skin in normal light passes.
- **Gold on the palette card:** the saved card shows the best gold under the season name.
- **Development database:** a separate development project was considered and declined by the owner (16 December 2026) as too much overhead; development and tests keep using the live project, as decided on 2026-12-04.

## 2026-12-16: The QR code unlocks after the two kiosk questions

At the project owner's direction, the result screen puts the survey first. The right side shows "Your full report is ready" with a blurred, locked QR code, what the phone report contains, and one progress mark per question. The left side asks "Do these colors suit you?" (question 1 of 2), then the 1–10 recommend question (2 of 2). The report is still issued after the first answer, and the QR code appears after the second. Consequences: survey and recommend response rates should approach 100% of customers who want the report, and QR handoff now also depends on answering. Because the answer unlocks something, recommend scores may run slightly higher than an unprompted survey; compare them only with other gated periods. The hero figure is an original profile with long straight black hair, not a trace of a reference photo.

## 2026-12-16: One-page phone report with jewelry and a plain-language face profile

At the project owner's direction:

- **Jewelry on the report.** The jewelry picks are a section of the report ("Perhiasan pilihan untuk Anda"). For season results the picks are grouped into four panels the customer swipes sideways, in the order necklaces and pendants, bracelets, earrings, rings, with tabs that follow the swipe and show each category's count. Empty categories stay, with a short message. Showing saved picks is a read; only the "Temukan perhiasan saya" button runs a recommendation, so a report view still never calls OpenRouter. `/results/<token>/discover` redirects to the section. Product impressions fire only for the panel in view.
- **About your face.** The report explains the result in plain words: undertone (warm or cool), depth, contrast and the camera's estimated face shape, each with what it means for colors and jewelry. The levels come from the confirmed season, not a new measurement.
- **Palette names.** All 160 season colors have unique names of at most two words in both languages.
- **Less noise.** The phone no longer shows the "Musim warna Anda · <family>" line above the season name. The kiosk keeps it.
- **Layout.** Swatches wrap to the screen width and every section fits a 320 px phone without sideways scrolling.

**Revised the same day:** the report opens on a conclusion. It shows the season, face chips (undertone, depth, contrast, face shape), the six best colors and the best gold, then "Bagikan hasil saya" (Share my result). Below are three closed sections in this order: jewelry, full palette, face details. Sharing sends the conclusion card, which now carries the face chips, together with a summary sentence. `#perhiasan` links (including the old discover page) open the jewelry section. On phones the logo is centered.

## 2026-12-16: Jewelry picks start when the customer opens the section

At the project owner's direction, season reports no longer need the "Temukan perhiasan saya" button. The customer's tap on the closed "Perhiasan pilihan untuk Anda" section is the explicit activation and runs the same recommendation request. Loading the page, following a `#perhiasan` link (which opens the section by script) and crawlers never start a run; in those cases the button is still shown. After a run the button becomes "Perbarui rekomendasi" (Refresh recommendations), and it comes back as a retry if the run fails. Legacy palette reports keep the button, because their form takes filters first.

**Jewelry carousel (same day):** season reports show each category as a sideways carousel of photo tiles carrying only the piece's name. Tapping a tile pops the piece up as a "medal": the photo inside a gold ring with a ribbon, then brand, gold, SKU and the reason it was picked, with "Lihat detail" leading to the product page. Category chips switch categories, so carousel swipes don't fight category swipes. Impressions still count only tiles actually in view.

**Medal is the detail (same day):** the medal pop-up is the product detail view. It records `product_detail_viewed` and shows SKU, gold, purity, weight, stones and the reason the piece was picked. Its main button is "Tunjukkan ke staf" (the existing staff card with staff triple-tap confirmation), which replaces "Lihat detail". The separate product page stays for legacy reports and old links.

## 2026-12-16: Sign-up before the phone report opens

At the project owner's direction (Sinar Fajar needs the customer data), scanning the QR first shows a sign-up form: name, email, phone number, and a required tick agreeing that Sinar Fajar keeps these details with the result to follow up on the visit. This is enforced on the server:

- The report page sends none of the result until the session has a `CustomerRegistration`.
- Product pages redirect to the report.
- Recommendation runs return 403 `registration_required`.

The scan itself still counts as `mobile_report_opened`, so QR handoff stays measurable apart from sign-up. The agreement is stored as a `Consent` (`customer_registration`, version `registration-2026-12-16`). It is separate from marketing consent, which stays optional under "Preferensi pemasaran". Erasure through "Privasi dan data" deletes the registration with the session. The kiosk no longer says "tanpa daftar" (no sign-up). This replaces the 2026-12-15 rule that picks need no registration. WhatsApp follow-ups use the number given at sign-up.

Open item for the client: the agreement text should be reviewed against Sinar Fajar's privacy policy (UU PDP) before production.

## 2026-12-17: Face-shape styling sets and face-first picks

The live catalog had 24 sample pieces, all yellow gold and only earrings and necklaces. Customers whose season suits white or rose gold were shown yellow gold, rings and bracelets never appeared, and an oval face had no face match at all. The project owner supplied a styling pack: 7 face shapes x 3 sets (Everyday Chic in yellow gold, Modern Statement in silver/white, Elegant Glam in rose gold) x 4 pieces, with a styling guide per face.

- Products gain `faceShapes`, the faces a piece is styled for (staff can set it under "Cocok untuk wajah"; CSV takes `a|b`). When set, it decides the face fit in every category, oval included. When empty, earrings and necklaces keep the line-and-shape rules.
- Ranking order: the season's gold first, then a piece styled for the face (guide tag before an inferred match), then the weighted score. Gold stays first because the guide itself says metal color follows the personal color analysis, not the face.
- The 84 pieces were loaded as products `OV1N` to `TP3R` (`prisma/sample-products/face-sets`). Their specifications are read from the photo and the guide: type, shape, scale, line, stones, finish, style and occasion. Oblong maps to `long`. Diamond and Triangle-Pear are stored as `diamond` and `pear`.
- The photos are AI concept visuals. Purity, material, weight, size, price and stock are left empty for staff. The silver set is recorded as white metal.
- Checked against the live catalog: for all 16 seasons x 5 estimated faces, the report picks four pieces, one per category, in the season's gold, from the set styled for that face.

Open items: confirm with Sinar Fajar which pieces exist and their real specifications; decide whether to retire the 24 earlier sample pieces.

## 2026-12-17: Camera estimates diamond and pear faces (face-shape-v2)

At the project owner's request, so the Diamond and Triangle-Pear sets can be matched, the face-shape estimate adds two shapes from the proportions it already measures:

- **Pear (shown as "segitiga" / "triangle"):** jaw at least 1.12 times the forehead width. Checked right after long.
- **Diamond ("belah ketupat"):** forehead at most 0.76 and jaw at most 0.74 of cheekbone width, with a narrow chin (at most 0.30). Checked after heart.

The thresholds are provisional, set against MediaPipe's average face like the other five, and are to be tuned with staff judgements in UAT. The forehead is measured at the brow line, so pear and heart are the least certain calls; a reading close to any boundary still gives no shape. Untagged pieces get no line-and-shape score for these two faces. Reports stored with `face-shape-v1` remain valid. Checked: for all 16 seasons x 7 faces (112), the live catalog gives the four-piece set styled for that face in the season's gold.

## 2026-12-18: Sign up, then everything at once

At the project owner's direction (least possible cognitive load), the phone's season report has no steps after sign-up. A category question ("Anda sedang mencari apa?") was built and removed the same day, before release, because it was one step too many.

1. **Sign up.** Five of the customer's colors, three fields, a one-line agreement with the full text under "Selengkapnya" (consent version `registration-2026-12-18`). This relaxes the 2026-12-16 rule that nothing of the result is sent before sign-up: those five color values are sent, but never the season, gold or face shape.
2. **Result and all pieces.** Season, traits, colors and best gold, then two pieces in each of the four categories: the best match in the season's best gold, and the best in its second gold. Tapping one opens its details with "Tunjukkan ke staf".

- The sign-up tap ("Buka hasil saya") is the explicit activation and starts the one run. Opening a link, reloading or a crawler never does. A registered report without a saved run shows one "Lihat perhiasan saya" button.
- A run now holds up to eight pieces, so event ranks go to 8. AI explains only the first four, the best gold of each category, so the run takes no longer than before; the others show the rule-based reason.
- Sharing, saving, the full palette, face details and everything about privacy and marketing are small links or closed sections at the bottom.
- The phone no longer asks whether the colors suit the customer, because the kiosk already does. "Color fit" now comes from the kiosk alone.
- The kiosk result no longer shows "Musim warna Anda · family" above the season name.
- Reports without a season keep their preference form.

The agreement text still needs Sinar Fajar's review against UU PDP before production.

## 2026-12-18: English everywhere

The project owner decided that Sinar Fajar, as an international company, uses English throughout. This replaces the earlier Indonesian phone report (2026-12-09) and Indonesian staff catalog labels.

- The organization's locale is `en-US`, and `en-US` is the default for new organizations (migration `202612180020_english_default`). The phone report, AI explanations and palette card follow it; the kiosk was already English.
- The staff catalog, the WhatsApp follow-up text and the page title are written in English only.
- All 108 sample pieces have English names, in the live catalog and in `prisma/sample-products`.
- The Indonesian phone translations stay in the code and return if the organization's locale is set to `id-ID`. Prices stay in IDR, and Indonesian phone numbers and CSV category names are still understood.
- The sign-up agreement is now shown in English. Whether an Indonesian version is also required belongs in Sinar Fajar's UU PDP review.

## 2026-12-20: The jewelry texts stay on Solar Mini 4.5

Claude Haiku 5.5 was tested with 20 real calls: 157 of 160 texts accepted and 17 of 20 customers with all eight, against 138 of 160 and 9 of 20 for Solar Mini 4.5. It costs about USD 0.00045 per customer against about USD 0.00008, and the project owner chose to stay on Solar Mini 4.5 for cost. Pieces whose AI text fails the checks keep the standard sentence. The app still leaves out the temperature and turns thinking off for Claude models, so switching later needs only the two model settings.

## 2026-12-20: Only the two golds that suit, and no repeated phrases

Each category shows one piece in the customer's best gold and one in the season's second gold. A category short on those now shows fewer pieces instead of filling up with the third gold. Long faces are balanced by width, so an AI text that adds length to a long face is rejected. A six-word phrase repeated from an earlier text of the same customer is rejected too, and that piece shows the standard sentence.

## 2026-12-20: The gold advice is shown once

In 20 real calls, 146 of 160 AI texts ended with nearly the same gold sentence. The jewelry section now says once, above the pieces, which gold suits the customer best and which also goes well. The pop-up and the AI text speak only about the piece's design, and the checks reject an AI text that mentions the customer's coloring or skin.

## 2026-12-19: Plain facts in, plain words out

A sample of 20 real calls gave good reasons, but the model repeated the catalog terms it was given ("horizontal line", "second-best metal match") and claimed that rings soften a jawline. The AI now receives everyday words for the look, coloring and gold. Ring and bracelet texts are about the hand and the coloring only; the checks reject any mention of the face there, and their heading is "Why it suits you". Harmless phrases such as "draws the eye" are allowed again. The time limit is 8 seconds.

## 2026-12-19: Each text gives two reasons, shape then color

One short sentence removed the noise but also the reasoning. Each text is now two compact sentences: what the shape does for the customer's face and why, then how the gold (and, from the AI, one more feature) goes with their coloring. The AI receives the reasons as facts: why each face shape takes certain shapes, the undertone, whether the gold is the season's best or second best, and the size match. The standard text follows the same order. Wording stays free and the limit is 260 characters. This replaces the single sentence in the entry below.

## 2026-12-19: One short reason instead of a formula

The first real AI texts read as noise: 20 to 30 words, the same compliment and structure for all eight pieces. Each text, AI or standard, is now one short sentence with one reason. The face shape stays in the label above it. The AI no longer has to name the face shape, say "suits" or avoid styling words. The checks keep only what would be false (metal, stones, prices, numbers, another face shape, a ring near the face), unkind, or over 160 characters. One request now writes all eight texts, so the AI can vary them. This replaces the wording rules in the two entries below.

## 2026-12-19: The AI text is an affirmation

The project owner set the AI's role: assure the customer that the recommended piece suits them. Every face text, AI or standard, now says plainly that the piece suits the customer and gives one reason. AI texts that never say so, or that express doubt ("might", "but", "doesn't"), are rejected. The rules still decide what is recommended, so the AI affirms a match that was actually made; a piece with no face match is affirmed by season or gold only.

## 2026-12-19: Recommended jewelry shows by category, with no lead piece

A version that led with one large "Your best match" was built and rejected by the project owner the next day. The jewelry section goes straight to necklaces, earrings, bracelets and rings, each with its two recommended pieces; tapping a piece opens its reason and details.

## 2026-12-18: AI explains why each piece suits the customer's face

At the project owner's request, the pop-up of every recommended piece now says "Why it suits your face", above the specifications.

- **Who decides:** the styling rules still decide which pieces suit the face. The AI only puts that match into words, using the piece's own line, shape, type and scale. A piece without a face match says "Why we picked it" and does not mention the face.
- **All eight pieces** are explained, in two requests of four sent at the same time. This replaces "AI explains only the first four". If one request fails, the other's texts still show, and the run keeps the failure in `failureCategory`.
- **Wording:** the pop-up shows "Your face shape: Diamond", then two short sentences in everyday language that speak to the customer: something lovely about their face shape, then why this piece's design goes with it. The standard sentences follow the same pattern. The styling rule behind each shape is given to the AI as guidance and never shown.
- **Checks before a text is shown:** for a matched piece it must address the customer and name their estimated shape, and no other. Blunt words (slimmer, narrow, big) and styling jargon (balance, volume, proportion) are rejected. The earlier checks (metal, stones, numbers, prices, other pieces) still apply. A rejected text falls back to the standard sentence.
- AI texts are marked "Written by AI". Only the estimated face shape is sent, never a photo, name or contact.
- The default AI time limit is 6 seconds instead of 3 (`AI_TIMEOUT_MS`), and the default daily limit is 1,000 requests instead of 100 (`AI_DAILY_REQUESTS`), because each customer now uses two. The limit of USD 2 a day is unchanged.
- Each customer's texts are written once and saved with their report. Sharing texts between customers was considered and dropped, because the saving is very small.
- **Needs a key:** AI runs only with `OPENROUTER_API_KEY`, and when hosted also `ENABLE_HOSTED_OPENROUTER=true`. Without them every piece shows the standard sentence. As of this date Sinar Fajar has no recorded AI call, so the wording and speed of the real model are not yet verified.
