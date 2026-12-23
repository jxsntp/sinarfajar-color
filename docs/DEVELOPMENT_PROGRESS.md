# Development progress

## 2026-11-25 — Repository setup

The repository began with an empty working tree and no application history on the current branch. The project context and v2 development plan were copied from the Sinar Fajar project folder. The master engineering instructions, architecture, database responsibilities, API boundaries, KPI definitions and v2 decision record are in place.

## Phase 1 — Implementation and verification

Implement in dependency order from the checklist below. The database and role matrix support the credential services, which supply trusted scope for the event API and route layouts. Use an isolated development database for verification. Phase 1 was verified before the separately requested catalog work.

- [x] Initialize the strict TypeScript application, route groups and domain modules.
- [x] Define the Prisma schema, tenant constraints, migrations and synthetic pilot seeds.
- [x] Implement staff authentication, role permissions, device registration and store scope.
- [x] Implement anonymous kiosk sessions and independent expiring, revocable report tokens.
- [x] Add environment validation, branding, feature flags, structured logging and idempotent event ingestion.
- [x] Verify migrations and seeds in development, tenant isolation, reset and report access, event persistence and route layouts.
- [x] Run unit and integration tests, browser checks, lint, type checking and a production build. Record results and outstanding acceptance criteria before phase review.

Phase 1 passed seven unit tests, six PostgreSQL and Supabase Auth integration tests, one production browser journey, lint, strict type checking and a production build. Both migrations applied and the synthetic seed ran twice. The browser journey covered real login, role-scoped navigation, device enrollment, the QR handoff, reset, event history and report revocation. Client inputs still include approved branding, representative inventory, privacy and retention decisions, and POS integration details. The [project context](PROJECT_CONTEXT.md) identifies the responsible parties and when these inputs are needed.

## Phase 2 — Catalog and mobile recommendation implementation

- [x] Extend the Phase 1 catalog, inventory, recommendation run and item records with an additive migration and tenant constraints.
- [x] Implement audited catalog administration and transactional mapped CSV preview/import.
- [x] Share SQL eligibility and bounded candidates between deterministic ranking, the provider adapter and the admin laboratory.
- [x] Implement explicit report-authorized activation, durable request deduplication, cost reservations, validation, fallback and current-inventory rendering.
- [x] Exercise mocked provider failures and concurrency, browser flows, database migrations, lint, types and the production build. Record live-provider verification separately.

### Implementation report — 26 November 2026

| Acceptance area | Evidence |
|---|---|
| Catalog management | The admin browser journey signed in, mapped a CSV column, imported a product, edited its store inventory and retrieved the exact image bytes uploaded to local Supabase Storage. Integration tests verified duplicate detection, atomic rejection of a mixed batch, archive behavior, partner management and audit records. |
| Eligibility and ranking | PostgreSQL tests exercised organization, store, stock, category, brand, purity, gold color and exact budget filters. Unit tests covered deterministic ranking, missing preferences, tie-breaking and structured output validation. |
| Inference boundary | The customer browser journey completed a kiosk session, reset the device, fetched a private report as a preview and opened it on a phone. Passive GETs created zero recommendation runs. The API rejected kiosk credentials. Explicit mobile activation produced an eligible selection and a working product detail link. |
| Reliability and accounting | Controlled OpenRouter responses exercised successful ranking, invalid SKUs, timeout, usage and cost capture, bounded rate-limit retries, cost limits and daily quotas. Concurrent equivalent activations dispatched once. Cached reads refreshed prices and excluded unavailable items. A simulated sellout during inference produced zero published items. |
| Administration and evaluation | The restricted lab ran a deterministic evaluation from the store catalog. Staff permission changes took effect on the next protected request. |
| Local validation | Eleven unit tests, twelve database/auth integration tests and two production-browser journeys passed. The additive migration applied to the seeded Phase 1 database. Lint, strict TypeScript and the production build passed. |
| Live provider and pilot targets | Pending. The environment has no OpenRouter API key, approved model or provider allowlist. Commercial model quality, live p95 latency below five seconds and actual cost below USD 0.02 per completed recommendation require representative pilot traffic. |

Rules are the default strategy. The current database contains synthetic development fixtures. Phase 3 builds on the synthetic development fixtures. UAT and production deployment remain pending.

## Local demo staff account

The local setup script generates a password in the ignored `.env` file. The seed provisions the demo identity and its Sinar Fajar Organization Admin membership on the loopback Docker stack. Two consecutive seed runs succeeded. The demo account signed in through `/login` and reached device registration in `/admin`. Lint, TypeScript, all 11 unit tests and all 12 integration tests passed. The Next.js production build passed with the existing Prisma client after Windows blocked replacement of the engine file during generation.

## Phase 3 — Experience-first kiosk and mobile discovery

- [x] Build the manual-first kiosk flow, optional local camera checks and timed reset.
- [x] Persist scoped report and consent data, issue a trusted-origin QR and build the mobile color guide.
- [x] Complete localized discovery, voluntary inquiries, try-on, feedback and sharing.
- [x] Add experiment assignments, measurement and offline event recovery.
- [x] Verify schema, local browser journeys and production build. Record pilot validation separately.

### Implementation report

| Acceptance area | Local evidence |
|---|---|
| Standalone kiosk | Browser tests reached the palette and gold guidance without a report, exercised camera denial and sampled a synthetic camera feed. Camera tracks stopped at reveal. A lost response left the result visible and QR issuance resumed with the original credential. |
| Secure handoff | A browser opened the trusted-origin report after kiosk reset. Tests verified no-store and no-referrer headers, revocation, expiry, hashed credentials and a separate store-scoped cashier code. |
| Explicit shopping | Preview traffic and unscanned sessions created zero recommendation runs. Tests rejected kiosk credentials and validated duplicate activation, live stock filtering, fallback and durable mobile experiment assignment. |
| Voluntary actions | The phone-sized Edge journey exercised keyboard navigation, palette-card download, explicit marketing consent and later contact. Integration tests verified in-store try-on and isolation of later contact from that queue. |
| Measurement | Visible QR and first mobile open use separate events. A simulated network failure replayed the QR event after reset. Repeated clicks on the same run and SKU recorded once. |
| Build and database | The additive migration applied locally. Lint, strict TypeScript within the production build, 11 unit tests, 15 integration tests and 3 Edge browser tests passed. |

### Pilot validation still pending

- Benchmark camera quality repeatability, kiosk rendering and average session length on the actual touchscreen and lighting setup. Record touch usability in both orientations.
- Confirm report handoff and accessible navigation on physical iOS and Android browsers and with a screen reader.
- Keep automatic color classification disabled until a qualified specialist validates it with representative participants.
- Use an approved OpenRouter key, model and provider to validate live model ranking, latency and cost. Local tests use controlled provider responses.
- Validate the actual public HTTPS handoff origin, approved social profile and store follow-up process in UAT.

### Personal color engine and catalog evidence

The guided kiosk uses 20 named fixture swatches across four tone groups and five hue families, plus three neutrals. The default studio requires a deliberate comparison. An enrolled development or UAT station can allow preview or consented research capture. The versioned research worker keeps frames and landmarks local and reports a coarse capture outcome. Public automatic classification is disabled.

Mobile reports keep the legacy palette presentation and display named snapshots for new guided results. Duplicate saves, token recovery before handoff, reset, expiry and revocation were exercised. Catalog edits and CSV imports accept optional verified visual components. Shared ranking scores all filtered store candidates before retaining up to 24 and keeps explicit gold preference separate from drape tone. Both engines use supported reasons and current inventory. Provider tests used synthetic responses.

The additive migration applied to the local Docker database. Lint, TypeScript, the production build, 21 unit tests, 32 integration tests and six Edge Playwright tests passed. The browser tests exercised camera denial, a same-origin Face Landmarker no-face result, track teardown, named and uncertain draping, failed QR saves, retries and the kiosk-to-phone journey. No production deployment was performed.

Development and UAT can use the fixture drapes, QR reports, rules, and named-station research capture. Physical references, approved SF inventory, representative kiosk hardware, real provider benchmarks and specialist-reviewed volunteer evaluation are pending. The [color pilot guide](COLOR_ENGINE_PILOT.md) records dependencies and the holdout procedure.

## Phase 4 — Retail operations and POS

- [x] Extend Phase 3 inquiries and try-ons with a store-scoped fulfillment workflow and operational notifications.
- [x] Add scanner input, cashier QR, POS adapter, import and reconciliation.
- [x] Add operational reporting and verify authorization, concurrency and production browser workflows.
- [x] Document local evidence and external integration blockers.

### Phase 4 implementation report

| Acceptance area | Local evidence |
|---|---|
| Correct store and single fulfillment owner | Real database integration tests routed phone requests to the originating store, blocked cross-store access and allowed one of two concurrent associates to claim the request. The browser received a new request through polling and advanced it to Ready. |
| Physical try-ons | The browser decoded a product QR from a synthetic camera feed, completed the assigned try-on and recorded independent customer confirmation on the phone. Integration tests covered numeric barcode matching, staff-recorded interactions and repeated scans or confirmations. |
| Notifications and analytics | Tests recorded new, unacknowledged, overdue and inventory-discrepancy alerts, exercised a failed external delivery with a retry lease and verified session-scoped operational events. |
| POS and reconciliation | The browser decoded the dedicated customer cashier QR and linked the mock receipt. Integration tests covered concurrent receipt replay, AI- and rules-assisted classification, recommended and non-recommended purchased items, an unmatched receipt, refund and cancellation adjustments, ordered inventory snapshots and CSV duplicate and missing references. |
| Build and migration | The additive migration applied to loopback PostgreSQL. Lint, strict TypeScript, the production build, 11 unit tests, 20 integration tests and 4 Edge browser tests passed. |

The manager report uses a seven-day view and shows pending requests at the time of viewing. The queue polls every ten seconds. The cashier code lasts 15 minutes and the configurable sale attribution window defaults to 180 minutes.

### Phase 4 pilot validation pending

The two-minute acknowledgment target requires measurement during staffed store operations. Browser camera tests used synthetic QR feeds; validate scanners and printed labels on the actual staff devices. Live n8n delivery requires an approved endpoint and credentials. Live POS and inventory integration require approved vendor documentation, a sandbox, credential and export access, store and SKU mappings, and agreed reconciliation and stock-freshness rules. See [Phase 4 setup](SETUP.md) for the CSV contract and handover details.

## Phase 5 — Retail intelligence and AI evaluation

- [x] Define timestamp, cohort, consent and missing-data rules for executive and product KPIs.
- [x] Implement scoped analytics, exports, experiment configuration and financial inputs.
- [x] Extend the AI lab with immutable prompts and historical comparisons.
- [x] Verify with known datasets, privacy checks, integration and browser tests, and the production build.

### Phase 5 implementation report

| Acceptance area | Local evidence |
|---|---|
| Executive, product and marketing dashboards | Next.js and Recharts render the kiosk-to-mobile funnel, independent marketing actions, product and category counts, experiment results and a data-quality view. Known fixtures proved distinct-session and matching-impression denominators. |
| Missing data and financial access | Tests kept unavailable sales, visitor counts and control comparisons explicit. Marketing analysts could export campaign metrics and received 403 from the financial and AI history endpoints. The financial reducer matched the approved-control fixture. |
| Evaluation lab | Admin browser tests saved a human-reviewed profile and generated historical results. The mocked provider test recorded a valid JSON shape with an invalid SKU, preserved fallback and usage, and deduplicated its evaluation batch. PostgreSQL rejected rewriting a stored prompt. |
| Experiment lifecycle and analysis | Database tests verified kiosk enrollment starts, pauses and stops, and that eligible mobile activation persists original B/C assignment despite later pause and fallback. Known fixtures checked matured sample sizes, absolute difference, relative uplift and uncertainty. |
| Build and migration | The additive migration applied locally. Strict TypeScript, lint, 15 unit tests, 23 integration tests, and 5 Edge browser tests passed. The production Next.js build used the freshly generated Phase 5 Prisma client because a Windows file handle blocked a second replacement of its DLL. |

Analysis uses Jakarta kiosk-start cohorts. Product-only filters preserve early funnel denominators. Unmatched or mock receipts do not enter verified purchase and revenue outcomes. Approved source data is required for footfall and verified marketing outcomes. Incremental contribution and projected ROI require a comparable approved control.

### Pilot validation pending

The local environment has no OpenRouter key or approved model/provider list. Live comparison, provider latency and cost remain unverified. Pilot KPI targets, uplift and financial contribution require mature cohorts, approved source coverage and comparable control data.


## Phase 6 — Security, UAT and production preparation

- [x] Implement and test credential expiry, quotas, signed jobs, privacy controls and scoped data erasure.
- [x] Implement and test stock freshness, offline reconciliation, readiness and aggregate monitoring.
- [x] Add GitHub verification and document setup, staff operations, UAT, release and recovery.
- [x] Apply the additive local migration and rehearse the synthetic backup restore in an isolated database.
- [x] Pass lint, strict TypeScript, production build, 15 unit tests, 30 integration tests and five serial Edge tests.
- [ ] Record hosted UAT, physical store hardware compatibility, external alert delivery, vendor or approved CSV operating evidence, hosted recovery and approval.

Phase 6 customer scope remains mobile activation only. The production dependency audit reported zero vulnerabilities after targeted upgrades. The environment remains a local synthetic implementation. See [the production readiness report](PRODUCTION_READINESS.md) for evidence and the release decision.


### Camera availability on registered kiosks

Manual camera preview is available on every registered kiosk after session consent and browser permission. The station registry continues to govern calibrated modes.

A smoke test on the development kiosk at localhost:3000 verified the camera option, recorded consent, displayed simulated video and stopped the track when switched off. Lint, 21 unit tests, 32 integration tests, the production build with TypeScript, and two focused Edge camera tests passed. Physical webcam testing remains pending.


### Local camera-generated palette

An enrolled manual kiosk on localhost can show an experimental palette after the user opts into camera analysis. The real MediaPipe worker returned vivid and dark swatches for a framed sample portrait and pale and muted swatches after its contrast was reduced. The unframed portrait reached the manual fallback. The browser stopped the camera after capture. Lint, 21 unit tests and all 33 integration tests passed, including the local-only exposure and automatic-report checks.


### Camera analysis to registered mobile recommendations

The development kiosk now ranks three colors and suggests one metal from the local camera capture. It saves the ranked snapshot and shows a private QR. The mobile detail page remains visible before registration. Submitting name, email and phone explicitly activates discovery using those colors and the suggested metal.

The live Edge smoke test ran the actual MediaPipe worker using a public test portrait. It verified three matching swatches on the kiosk and the mobile page, QR access after kiosk reset, a 403 before registration, exactly three form fields, and two seeded inventory recommendations after registration. Registration fields were absent from the activation payload. Lint, TypeScript, all 21 unit tests, all 34 integration tests and a production build passed. Physical phone scanning requires a trusted HTTPS report origin, and public camera ranking still requires validation.


### Four jewelry categories in camera discovery

Camera-based mobile discovery selects one eligible item each for earrings, necklaces, rings and bracelets when the store has stock. The results show a separate section for each category. A refresh reselects candidates using current stock. The local demo seed includes labeled sample earrings and a bracelet alongside the existing necklace and ring.

A live Edge test verified four populated category sections after camera analysis, QR handoff and registration. The integration test verified category aliases, one result per category, and the replacement or removal of sold-out recommendations on refresh. Lint, TypeScript, 21 unit tests, 34 integration tests and the production build passed.

### 27 November 2026 — Photo-only trial catalog

The new store-scoped photo catalog accepts batches of catalog pictures and supports reviewing, publishing, and archiving visual tags. When an approved vision model is configured, administrators can request tags from the upload screen. The registered mobile trial matches approved catalog photos to the camera palette and shows one visual pick per available category. The original images load through the report origin. Only the commercial catalog supplies specifications, price, and availability.

The additive migration ran on the isolated development database. All 21 unit tests and the 13 targeted color and discovery integration tests passed. The new integration fixture used a controlled provider response to verify proposals, multiple candidates per category, validated selections, report isolation, cached activations, archiving, and rules fallback. An Edge test verified staff upload and publication, three-field registration, all four mobile categories, the original bytes on the report origin, and one styling impression. Lint, TypeScript and the production build passed. The live provider configuration and actual Sinar Fajar catalog photos remain pending.

### Windows build with a running kiosk

Windows was holding the generated Prisma engine open while the kiosk used the database, which prevented `prisma generate` from replacing it. When the installed Prisma CLI has the matching engine revision, the Windows server loads that library so the generated copy remains available for builds. The full `npm run build` passed while the kiosk kept the same process and reported database readiness before and after the build. Lint and all 21 unit tests passed.

### Vercel configuration and Supabase readiness

Hosted builds now report all missing or invalid environment settings before compilation. The runtime uses the same validation and readiness checks that the kiosk organization and required catalog tables can be queried. A deployment can explicitly disable the inventory age cutoff with `INVENTORY_MAX_AGE_MINUTES=off`.

All 10 approved migrations applied to the initially empty Supabase application schema. The configured Sinar Fajar organization was then created and verified. The completed hosted env file passed preflight. A local production-mode server using the hosted database returned HTTP 200 for readiness, the kiosk, and the staff login page. Lint, 25 unit tests, 14 targeted integration tests, and the full local build passed. Vercel settings and deployment remain pending.

### Kiosk session transaction deadline

A live session-start request with a diagnostic device returned HTTP 500 after 6.6 seconds and committed no session. The diagnostic device was revoked. Session startup now allows up to 15 seconds in its transaction for the device lock, experiment assignment, and event write. Server logs include Prisma error codes when database failures cause a 500. The integration regression holds the device lock past Prisma's five-second default and verifies that the new session persists.

### Hosted camera styling trial

The configured HTTPS kiosk origin now offers the camera trial after an enrolled manual session starts. Session startup and report issuance enforce the same station and origin checks. The existing consent and manual fallback apply, and report issuance uses a 15-second transaction deadline for the additional consent and result writes. The integration checks cover local eligibility, the configured HTTPS origin, an unrelated host, missing consent, and the ranked palette handoff.

The live kiosk confirmed the camera capture and QR creation. The mobile report and discovery screens now accept a stored trial via its report bearer. Registration and explicit recommendation activation use the same trial authorization on hosted deployments. The production-mode integration scenario exercises the trial palette, consent, registration and activation with the isolated development database.

### 27 November 2026 — Camera measurement quality (color engine part A)

The capture worker now measures skin from both cheeks and, when hair or glasses leave it clear, the forehead. The thin skin strip above each brow is used only for brow contrast. Skin and reference regions use trimmed medians that drop the lightest and darkest 10% of pixels, removing highlights and shadows. Brow lightness uses the darkest half of brow pixels so skin between hairs no longer dilutes the contrast. Cheek-to-cheek lightness replaces the brow strips for the uneven-lighting check, and a capture is rejected when a frame's skin color drifts more than ΔE₀₀ 6 from the capture median.

Each capture summary derives chroma, CIELAB hue angle and individual typology angle (ITA°) from the median skin color. These remain local and are not stored in reports or events.

A gray card in the on-screen reference square now white-balances each frame using a Bradford adaptation that keeps the card's measured lightness. The localhost trial uses the card when one is detected. A research station can require it with `whiteReference: true`. Frames whose card reading drifts more than ΔE₀₀ 3 from the capture median are dropped, and balanced and unbalanced frames are never combined. A card overlapping the face bounding box or with a chroma above 15 is ignored.

The kiosk preview camera now uses the shared camera runtime, so there is one implementation of opening, stopping and track cleanup. The method revisions changed to `contrast-rule-fixture-v2` and `camera-harmony-trial-v2` because the measurement changed. The fixture tone thresholds are unchanged and remain provisional.

Lint, TypeScript, all 32 unit tests, all 35 integration tests, the production build and all 7 Playwright specs on Edge passed. The new unit tests use a synthetic face image with landmark masks to verify brow contrast, cheek skin, hair over the forehead, uneven lighting, pose and face-count failures, cast correction and the required-card failure. No real face or physical gray card has yet been tested on kiosk hardware, so the region masks and card limits still need a bench check.

### 27 November 2026 — Feminine and masculine color styles

Before drape comparison or camera analysis, the kiosk offers **Semua gaya**, **Feminin** and **Maskulin** (all styles, feminine and masculine), with all styles selected by default. The camera ranking, the drape result palette and uncertain-result neutrals use only the chosen set. The kiosk and phone headings show the chosen style, and the phone shade picker shows the same set. The new `sf-drapes-fixture-v2` revision keeps the original 23 swatches and adds 21 style-tagged display fixtures. Every style offers at least three shades for each tone pair. The additive `202611270011_color_style` migration adds the nullable `ColorAnalysis.colorStyle` column with a value check, and it was applied to the local development database.

Lint, TypeScript, the production build, all 34 unit tests, all 36 integration tests and all 7 Playwright specs on Edge passed. The new tests cover the revision's preserved swatches and lineage matching, the minimum shades for each style, style-limited camera ranking, the stored style, rejection of trial swatches outside the chosen style, and the feminine kiosk flow with its report payload. The added colors are illustrative and still need physical drapes and measurement.

### 27 November 2026 — Descriptive face measurements (data collection step 1)

The new `face-geometry.ts` module measures from the existing landmarks:
- face length-to-width ratio;
- forehead, jaw, chin, nose and mouth widths relative to the cheekbones;
- jaw angle and chin depth;
- the middle-to-lower facial third ratio;
- cheekbone height and approximate cheek prominence;
- eye width, openness, spacing and iris distance;
- brow arch and lip heights.

Frame sampling also measures lip color and its lightness contrast and redness against the skin. In the localhost trial, the landmark model's expression scores mark each frame neutral or not. The console readout lists every frame, including rejected ones, and gives the median and spread of each measurement over accepted neutral frames. The measurements do not leave the browser or affect results. The study input accepts approved values under `face`.

Lint, TypeScript, the production build, all 39 unit tests and the camera, kiosk and photo-trial Playwright specs on Edge passed. The new unit tests check each proportion against a synthetic face with hand-calculated values. They also cover missing depth, incomplete meshes, the neutral-expression limits, feature summaries, and lip contrast and redness on a painted synthetic face. The landmark choices have not yet been checked on real faces. The upper facial third, iris color and hair color are not yet measured.

### 27 November 2026 — Station chart calibration (color engine part B)

Administrators can calibrate a station camera at `/admin/calibration` on the kiosk browser. The page:
- locks the camera's exposure and color-temperature controls where the browser exposes them;
- overlays a 6 × 4 guide for a ColorChecker Classic and samples the middle of each patch over 15 frames;
- fits the camera-to-XYZ transform on 18 patches and checks six held-out patches, including light skin, with CIEDE2000;
- shows the error for every patch and rejects clipped readings and an upside-down chart;
- outputs the device's `COLOR_STATIONS` entry with its locked camera settings, without storing anything.

The reference data uses the published 2005 BabelColor averages adapted from D50 to D65. A current `manual` station entry now supplies the localhost camera trial's calibration, camera settings and gray-card requirement, and the saved trial records that calibration revision. On-screen swatches and metal samples are now always converted as sRGB. They were previously converted with the camera calibration, which would have distorted swatch scores once a real calibration was used.

Lint, TypeScript, the production build, all 42 unit tests, all 37 integration tests and all 8 Playwright specs on Edge passed. The new tests fit an ideal sRGB camera with a mean held-out error below 1.5. They cover the rejection paths, the station entry, the current and stale station lookup, and the administrator page end to end with a synthetic chart video. No physical chart or kiosk camera has yet been measured, and the provisional targets still need the hardware review.

### 27 November 2026 — Kiosk experience redesign (first pass)

- **Comparison:** the drape comparison now fills the right half of the kiosk with two large previews, each a neutral outlined figure wearing the drape color. Customers tap a preview to choose it. Progress dots show the six comparisons. When the camera preview is on, the drapes stay overlaid on the video and the choices stay in the left column.
- **Privacy screen:** one primary action. Camera analysis is primary where the trial is available, otherwise manual comparison. The other paths are secondary links, and the staff-assisted toggle moved to the session footer.
- **Result:**
  - The swatches the customer picked during comparison, or the three ranked camera colors, appear first and larger under "Pilihan Anda" (your picks), followed by "Warna lain untuk dicoba" (more colors to try) and the neutrals.
  - The result heading is now a short label instead of a large serif line.
  - The swatch grid uses fixed columns so long names no longer break the alignment.
  - The right half shows an arch built from the customer's own colors in place of the generic artwork.
- **Enrolled kiosks:** they no longer show device enrollment or the staff sign-in link to customers. Staff can still open `/login` directly.
- **Fixes:** the "Keduanya" and "Belum yakin" links had run together and are now separated, text links have 48 px touch targets, and the heading takes focus without scrolling.
- **Portrait layout:** portrait screens put the stage first and center the content.

Lint, TypeScript, the production build, all 42 unit tests and all 8 Playwright specs on Edge passed. The kiosk test now also checks the picks section and the hidden setup links on an enrolled kiosk. The screens were reviewed in screenshots at 1280 × 800 and 1080 × 1920. They have not yet been tried on the store's touchscreen.

## 28 November 2026 — Analyst-style comparison

The comparison now follows how a draping analyst works, instead of asking which tones the customer prefers.

- **Question:** with the camera preview on, the customer sees their own face, so the kiosk asks which drape makes the skin look more even and the under-eye shadows softer, with a hint to look at the face, not the fabric. In staff-assisted sessions the same question is addressed to staff holding physical drapes. Without the camera or staff, the kiosk says plainly that it is asking which color the customer would rather wear.
- **Order:** gold against silver metal first, then two light-against-deep comparisons, two clear-against-soft, and two between the leaders of each dimension. Later steps depend on earlier answers. The tone result rule is unchanged. The manual method is now `manual-drape-v2`.
- **Camera trial:** the engine's top two colors are each compared against the same hue family in the opposite tone before the result appears. Two agreements confirm the trial, a mix shows it with a note, and two opposite choices overrule it and continue into the full comparison with the preview still on.
- **Storage:** `ColorAnalysis.metal` records the metal step and `ColorAnalysis.engineCheck` records `confirmed`, `split` or `overruled` (migration `202611280012_drape_checks`, applied to the local development database only). The mobile report suggests the chosen metal.

Lint, TypeScript, the production build, 44 unit tests, 38 integration tests and all 8 Playwright specs on Edge passed. The trial confirmation is covered by unit and integration tests only, because the browser fixtures cannot produce a real face for the trial. The flow has not been tried on the store touchscreen.

## 28 November 2026 — Face-metered exposure

Webcam auto exposure meters the whole frame, so a bright background leaves the face dark. On a camera without locked station settings, the kiosk now samples the cheeks and nose inside the face guide twice a second and steers exposure compensation, then a manual exposure time, then brightness, whichever the camera exposes. It corrects only a face clearly too dark (mean luma below 95) or near clipping (above 190), so darker skin is not pushed toward one target. It pauses during a capture, stops when staff move the exposure slider, and never runs on a calibrated station. When no control can move further, the kiosk asks for front light. 47 unit tests, the build and all 8 Playwright specs passed. It has not been tried on a physical webcam yet, and whether it helps depends on which controls the webcam exposes to the browser.

## 4 December 2026 — Camera to 16-season kiosk

The kiosk is now a single camera flow: start, a privacy notice, the camera, and a 16-season result with a QR code to the phone report. The drape comparison, the metal step, the style choice, the staff-assisted toggle, the manual palettes and the research capture button are removed from the kiosk. The report API still accepts the older result kinds, and the QR handoff, phone report, discovery, admin, catalog and calibration pages are unchanged.

- **Classifier:** `seasons.ts` places a face on three axes from the capture summary: temperature from the skin hue angle, depth from skin and brow lightness, and clarity from skin-to-brow contrast and skin chroma. The nearest of 16 prototypes (four seasons, each pure, tint, tone or shade) is the result, with the next two seasons and a clear or close confidence. Its scale constants are starting values, not a validated model, so the kiosk and report call the result a camera estimate (`season-16-v1`).
- **Palettes:** each season has ten named colors, four colors from the opposite family to avoid, and a best metal (yellow gold for warm, white gold for cool, rose gold for soft variants).
- **Storage:** the result is stored as the existing camera trial with an optional `season`. Its tone groups and metal follow from the season and are checked on the server (`invalid_season`), so jewelry discovery and registration work unchanged. Method `season-16-v1`; no schema change.
- **Staff detail:** a collapsed "Detail pengukuran (staf)" panel shows the measurement JSON: axes, nearest seasons, capture summary, frame counts and face-feature medians. The full readout still goes to the browser console.
- **Stations:** a calibrated station of any mode now supplies its calibration to the camera analysis.
- **Brand:** warm ivory `#F7F2E9` ground, burgundy `#861E2C` actions, champagne-gold hairlines, Cormorant Garamond and Jost (replacing Instrument Serif and DM Sans), and a serif-capitals wordmark with a script "Signature" line. Migration `202612040013_signature_accent` updates the pilot organization's stored accent from the previous plum.
- **Phone report:** a season result shows the same season card, and the palette card uses the season's ten colors.

Browser tests use a development-only `window.__seasonFixture` in place of a face, because a fake camera cannot show one. The real capture path is covered up to the faceless-video retake.

## 4 December 2026 — Database latency

The live Supabase database is in `ap-northeast-1` (Tokyo), so each sequential query's round trip adds directly to request time.

- **Region:** `vercel.json` pins functions to `hnd1` next to the database. Vercel's default region is in the US, where kiosk start and report issue each paid about fifteen trans-Pacific round trips.
- **Local connection:** local development uses the session pooler. Measured from the office network, a query took about 1.3 s through the transaction pooler (`pgbouncer=true`) and about 0.27 s through the session pooler. Migrations use the session pooler because the direct host is IPv6-only.
- **Fewer round trips:**
  - Event writes lock the session and read the experiment versions in one statement.
  - The experiment plan is locked and read in one statement.
  - Kiosk start locks and touches the device with one `UPDATE … RETURNING`.
  - The kiosk heartbeat checks and refreshes the device in one statement.
  - Staff authorization runs its independent lookups in parallel.
  - The phone report's layout and page share one token lookup and one brand lookup per render through `React.cache`.

Verified: typecheck, lint and 54 unit tests pass. Each rewritten statement was run against the live database in a rolled-back transaction, and its results matched the previous Prisma queries. Not verified: integration and browser suites, which need the local Docker stack (its engine does not start on this machine), and the hosted region change, which takes effect on the next Vercel deploy.

## 4 December 2026 — Hosted Supabase for development and tests

The local Docker stack is gone (see DECISIONS, 2026-12-04).
- **Removed:** `compose.yaml`, the local storage and photo-bucket scripts, the SQL bootstrap files, and the loopback fallbacks in photo upload, the env schema and the CSP.
- **Tests:** the test guard (`tests/support/test-env.ts`) now requires `APP_ENV=development`, a hosted `*.supabase.co` Auth URL and `SUPABASE_SECRET_KEY`. Test staff identities are created confirmed through the Auth admin API.
- **Seed:** the seed creates the demo staff account the same way when `DEMO_STAFF_PASSWORD` is set.
- **CI:** CI reads the Supabase settings from repository secrets, checks migration status and never applies migrations.

Verified: typecheck, lint, 54 unit tests, the seed against the live project (staff account skipped until the secret key is set), and the test guard's missing-key message. Not yet run: the integration and browser suites, which need `SUPABASE_SECRET_KEY` in `.env`.

**Test run against hosted Supabase (4 December 2026):**
- **Integration:** 39 of 40 passed. **Browser:** 6 of 8 passed. The three failures are all photo uploads: the hosted project has no `product-photos` Storage bucket yet.
- **Adjustments:**
  - Integration files run one at a time, to stay within the pooler's connection limit.
  - Test timeouts are longer. In development, transactions get at least a minute (`transactionTime` in `src/lib/db.ts`); hosted limits are unchanged.
  - The kiosk browser test matches the season name exactly, because the staff readout JSON also contains it.
- **Storage bucket:** with the project owner's approval, the public `product-photos` bucket was created on the hosted project (4 MiB limit; PNG, JPEG and WebP only). The photo integration test and both photo browser tests then passed. All 40 integration and 8 browser tests now pass against hosted Supabase.

### Season draping, calibration, hair and eyes, and color fit feedback (9 December 2026)

Customers said their season colors did not suit them, and 13 of the first 15 live results were cool seasons. See DECISIONS.md, 2026-12-09.

- **Draping confirmation:** after the capture, the kiosk shows the live face framed by two seasons' colors, three times (warm against cool, then the nearest seasons of the chosen temperature). `src/domains/color-analysis/season-draping.ts` holds the order; `src/app/(experience)/kiosk/season-drape.tsx` the screen. The kiosk sends the camera's season with the confirmed one and the server stores the agreement in `engineCheck`.
- **Calibration:** the season analysis requires the gray card in every frame.
- **Hair and eyes:** `sampleIris` and `sampleHair` in `regions.ts` measure iris and hair lightness; `seasonAxes` uses them for depth and clarity when at least half of the frames measured them. Method `season-16-v2`.
- **Feedback:** "Do these colors suit you?" on the kiosk result and the phone report, recorded as `color_fit_yes` / `color_fit_no`, with "Colors suit me" and "Color fit answers" in the dashboard metrics.

Not yet done: fitting the scale constants on analyst-labeled customers (step 4 of the plan). The hair and iris midpoints are starting values. Draping and capture have not been tried on real faces or store hardware; automated tests use a face fixture.

### Local kiosk connects itself (9 December 2026)

At the project owner's request, a kiosk opened on localhost in development no longer needs a device key. `POST /api/kiosk/enroll` without a key registers a "Local development kiosk" device and sets the device cookie, only with `APP_ENV=development` on a loopback host (`src/domains/devices/development.ts`). Hosted kiosks are unchanged. `LOCAL_KIOSK_AUTOCONNECT=false` turns it off; the browser tests set it so they still cover manual enrollment. Each new browser profile registers its own device row in the shared database.

Verified in the running app: the kiosk connected without a key and started a session.

### Automatic face-metered exposure removed (9 December 2026)

At the project owner's request, the kiosk no longer steers camera exposure from the face (the "Adjusting to the light…" step). The camera keeps its own automatic exposure, a calibrated station still applies its fixed settings, and the gray card still balances every frame. Removed `src/domains/color-analysis/exposure.ts` and its unit test.

### Capture no longer switches the webcam to manual exposure (9 December 2026)

On the owner's Windows webcam the kiosk picture went dark when a capture started and the capture failed. The capture had switched the camera to manual exposure at its current exposure time, which drops the automatic gain on many webcams. The kiosk now leaves exposure and white balance automatic; a calibrated station still applies its configured settings when the camera opens.

## 10 December 2026 — First-version release changes

- **Device management:** `/admin` lists every kiosk and POS device with store, status, last seen and key expiry, and lets an admin register, rename, issue a new key (the old one stops working) or revoke a device. A new key is shown once, with "Use this browser as this kiosk".
- **Admin accounts:** `npm run admin:create -- <email>` with `ADMIN_PASSWORD` creates or promotes an Organization Admin.
- **Kiosk flow:** the result is a snapshot; the report and QR are issued only after the customer answers whether the colors suit them, with one re-comparison without the rejected season. The QR copy points to the full report and jewelry recommendations on the phone.
- **Interaction tracking:** `ui_interaction` events with a control slug for kiosk and phone controls; "Most used controls" on the dashboard. Migration `202612100014_ui_interaction_target` was applied to the development database.
- **Tests:** unit tests cover the re-check shortlist and event target rules; integration tests cover device rename, re-key and revocation, and ui_interaction counting; the kiosk browser test covers the snapshot, the fit-gated QR and recorded control presses.

## 11 December 2026 — Product specifications and styling attributes

- **Schema:** migration `202612110015_product_attributes` adds nullable styling and specification columns to `Product` and makes `purity` optional; applied to the development database.
- **Admin catalog (`/admin/catalog`):** Indonesian product list with photos and status (Belum ada harga, Stok, Diarsipkan) and a grouped form (Identitas; Ciri dan gaya; Spesifikasi; Toko, harga dan foto) using dropdowns and checkboxes from the standard lists. Price is optional.
- **Recommendations:** the confirmed season is kept in the palette context, and `styleFit` adds a bounded score and an Indonesian/English reason from the product's Tampilan, Batu and Permukaan. The OpenRouter payload includes the attributes.
- **Sample data:** 24 products (E01–E15, N01–N09) with one PNG each cut from the client's sheets, loaded with `npm run catalog:samples` into the development catalog. Eight rows follow the client table; sixteen record only what the photo shows, with placeholder names and no Kesan or Acara. No price or stock was created.
- **Tests:** unit tests for style fit; the catalog browser test covers the Indonesian form, attributes and a product saved without a price.

## 11 December 2026 — Camera analysis without a gray card

- A development kiosk rejected every frame: the season analysis required the gray card, and none was held up. The card is now used when it reads and is required only for a station calibrated with one.
- Faces narrower than a fifth of the frame were rejected as "pose" and shown the generic "unstable" message. The limit is now a sixth, and a pose failure tells the customer to move closer and look straight at the camera.
- Tests: unit (color regions) and the camera-trial station integration test updated.

## 11 December 2026 — Portrait TV kiosk and attract screen

- Portrait layout for the kiosk (every step), sized from the screen width; checked at 1080×1920 for attract, privacy, camera, draping, result and QR, and at 1440×900 for landscape.
- New attract screen: curiosity headline, a draped mirror cycling through the 16 seasons with blended colors, three facts about the flow and a pulsing start button. The headline is larger (two lines on a portrait TV) and the intro paragraph is replaced by three icons with short labels: Kulit tampak cerah, Mata lebih hidup, Perhiasan bersinar. Reduced motion stops the cycling and animations.
- The gray card square follows the real camera frame (mirrored, cropped); new unit tests in `tests/unit/preview-geometry.test.ts`.
- "Akhiri sesi" moved to the bottom of every step; kiosk buttons are pills; the fit prompt no longer says the question is "beside" the QR.

## 12 December 2026 — Staff sign-in stays valid through a shift

- Staff sessions now refresh through `src/proxy.ts` (refresh token in an HTTP-only cookie, 12-hour session). Before, the access token expired after about an hour and staff were signed out.
- Unit tests in `tests/unit/staff-session.test.ts`. Checked against hosted Supabase: an expired token with a valid refresh token gets new cookies, and a bogus refresh token clears them and redirects to sign-in. The analytics, catalog and operations browser specs (which sign in) pass.

## 12 December 2026 — Dashboard scorecard, customers and client catalog

- Dashboard rebuilt around the project-context KPI scorecard (targets and status), a kiosk → phone → store journey, recent customers and a catalog gallery with photos and price/stock status. Product intelligence shows photos.
- New `/dashboard/customers` list and `/dashboard/customers/[id]` detail with contact details (role-gated, audited), season, palette, preferences, recommendations, inquiries, try-ons, purchases, feedback and timeline.
- Hosted dev catalog: the 24 client SKUs with their Supabase Storage photos are active; the 4 `DEMO-` products are archived.
- Unit tests in `tests/unit/scorecard.test.ts`. Checked on a production build against hosted Supabase with a temporary org admin (deleted afterwards): scorecard, journey, 127 sessions with 3 registered customers, customer detail, and all 24 catalog photos loading.
- `tests/browser/journey.spec.ts` no longer relies on the seeded `DEMO-A01`: it un-archives its own test necklace (`TEST-JOURNEY-N01`, brand "Browser Test Atelier") for the run, filters the phone form by that brand, and archives it again afterwards. The analytics, catalog and journey browser specs pass.

## 12 December 2026 — Recommendations without stock or price

- Phone recommendations now come from all active catalog products; stock, price, stock age and budget no longer filter them. All 24 client SKUs are recommendable.
- The phone no longer shows a price or "available at this store", and no longer asks for a budget. The offline notice now says recommendations cannot be refreshed instead of mentioning price and stock.
- The dashboard catalog section shows the 24 products with photos and gold color; stock status is gone.
- Tests: an unpriced candidate ranks without budget effects (`tests/unit/ranking.test.ts`); discovery and color-engine integration tests now withdraw products by archiving them instead of setting stock to zero.

## 12 December 2026 — Kiosk copy, countdown, golds and recommend score

- Kiosk switched to English; new hero ("FREE Color Analysis", "No minimum purchase :)", "Find My True Season"), friendlier unisex figure, "Yes, I understand" consent button.
- 3-second hold-still countdown with a camera dot before capture.
- Result lists yellow, rose and white gold, best first.
- New 1–10 "recommend Sinar Fajar" question after the color-fit answer, stored as `Feedback` (`recommend`) through `POST /api/kiosk/feedback`.
- New landscape kiosk layout: every step fits one screen at 1920×1080, 1440×900 and 1366×768, as well as 1080×1920 portrait.
- Browser specs (kiosk resilience, color camera, journey) use the English kiosk wording and check the countdown, the gold order and the stored recommend score.
- Not done: storing customer photos for an outward-facing mall screen (needs a privacy decision); the hero's second description line was left blank in the brief.
- Performance: Prisma `relationJoins` enabled; customer detail, customer list and the analytics report load their relations in one query (see DECISIONS 2026-12-12). Local timings: customer detail 6.6 s → 1.0 s, dashboard data 6.7 s → 3.1 s.
- Migration `202612120017_recommend_score` applied to the hosted database (12 December 2026, with project-owner approval): `Feedback.rating` is 1–10 for subject `recommend`, 1–5 otherwise. `kiosk-resilience.spec.ts` passes, including the stored recommend score.
- Camera guide follows the detected face (live MediaPipe tracking on a small preview copy); falls back to a 3:4 face-shaped oval. Checked: unit placement tests, camera browser test and screenshots of the fallback; following a real face still needs a check on the kiosk camera.
- Dashboard trimmed to scorecard, journey, trend, recent customers and top 10 products; the rest is under Exports and logs (new `daily` and `controls` CSVs). Archived products hidden from the dashboard and admin catalog.
- Removed the store operations/reconciliation, financial inputs and station calibration pages (server APIs kept). Browser tests updated: the operations test checks the linked sale in the database; the calibration browser test and chart unit test are removed.
- Staff pages check the signed-in user once per request and in one round trip; the dashboard loads its report in parallel. Forged-token integration test added.
- Rules now decide every phone recommendation; AI (Upstage Solar Mini 4.5 via OpenRouter, the cheapest JSON-capable model) writes a fact-checked explanation per piece, falling back to the rule reason. Tests: 7 unit tests for the fact check and request; discovery and color-engine integration tests rewritten for rules-only ranking and explanations. Live AI quality unverified: no OpenRouter key is configured yet.
- Estimated face shape (oval, round, square, heart, long) from the kiosk camera's face proportions now guides earring and necklace ranking (weight 2); only the label is stored; camera notice v2. Unit tests for the estimate and rule; the camera integration test checks the label is stored.

### 2026-12-14 — In-store requests without stock

- Removed the verified-stock requirement from phone inquiries and try-on requests (`src/domains/inquiries/customer.ts`). See DECISIONS 2026-12-14.
- `tests/integration/experience.test.ts` now also sends an in-store inquiry; it and `operations.test.ts` pass (7 tests). Typecheck and build pass.
- Verified end to end on a production build: a phone try-on request reaches the Store operations queue.

### 2026-12-14 — Landscape TV and new logo

- SF sunburst logo on every page and as the app icon; landscape kiosk sized for the store TV (see DECISIONS 2026-12-14).
- Checked every kiosk step for page and panel overflow at 1920×1080, 1366×768, 1280×720 and 1080×1920: none. Reviewed screenshots of the kiosk, phone report, sign-in, staff queue and dashboard.
- Typecheck, lint, 88 unit tests and the kiosk, camera, journey and operations browser tests pass. The operations test failed once waiting for the cashier QR decode and passed on rerun.

### 2026-12-14 — Demo data removed from the shared database

With project-owner approval, test and demo data were backed up to `backups/2026-12-14-demo-data/` (git-ignored; contains customer contact details) and deleted:
- 105 test organizations with everything in them, 138 test staff logins (`@example.test`) and their profiles and memberships.
- All sinar-fajar customer activity (479 sessions across all orgs, reports, events, recommendation runs, inquiries, try-ons, survey answers, registrations), store alerts, the 5 archived products and 89 test kiosk devices.
- 141 product photo files no longer referenced by any product.

Kept: the sinar-fajar organization, the Puri Mall store, the 24 SKUs and their photos, 3 staff accounts, the 5 named devices and the sinar-fajar privacy audit log. With the owner's approval, the last 73 test organizations and their 77 prompt versions were then backed up and deleted, lifting the `immutable_prompt_version` trigger only inside that one transaction; the trigger is enabled again. Only the sinar-fajar organization remains.

## 2026-12-14 — Removed the AI laboratory, experiments, POS sales and store alerts

- [x] Removed `/admin/ai-lab`, `/api/admin/ai-lab`, `/api/admin/evaluation` and the lab role area; the explanation model stays an environment setting.
- [x] Removed the A/B experiment setup: no kiosk or mobile arms are assigned, events no longer record experiment versions, and the dashboard variant filter and experiments CSV are gone.
- [x] Removed POS sales matching: `/api/pos/checkout`, `/api/operations/pos`, `/api/operations/reconciliation`, the phone cashier code and the staff cashier QR link.
- [x] Added **Bought it / Didn't buy** on completed in-store requests in the staff queue; purchase KPIs count staff-recorded outcomes. Removed the revenue and average transaction value KPIs.
- [x] Removed store alerts (`/api/operations/alerts`, the queue section and the dispatch job). Try-on scans no longer require stock.
- Verified: typecheck, lint, 88 unit tests, 13 integration tests (analytics, experience, operations, discovery), production build, and the operations, journey, analytics and kiosk browser tests. The tests wrote new test organizations and users to the shared database.

## 2026-12-15 — WhatsApp follow-up, staff assist, TV idle loop and phone fixes

- [x] Phone: gold tags translated, registration heading follows registration, empty jewelry categories hidden.
- [x] WhatsApp follow-up for registered customers, with a **Message on WhatsApp** link in the staff queue.
- [x] Staff assist view at `/staff/assist` (`POST /api/operations/assist`), linked from the request queue.
- [x] Full-screen idle loop on the kiosk start screen.
- [ ] Rings and bracelets: needs SKUs and photos from Sinar Fajar; the code is ready.
- [ ] Automatic WhatsApp sending: needs a WhatsApp Business provider account.
- Verified: typecheck, lint, unit tests (new: WhatsApp numbers, assist codes, gold names), operations integration tests (new: WhatsApp follow-up, assist view, no handoff on staff scan), production build, and the idle-loop, store operations (with assist), journey, kiosk and photo-catalog browser tests.

## 2026-12-15: Case study exports

- [x] Row-level exports `sessions`, `events`, `requests` and `feedback` on Dashboard → Exports and logs, gated to dashboard roles and the staff member's store. Integration test `exports the whole journey as row-level CSVs without contact details` passes.
- [x] `docs/CASE_STUDY.md`: case study outline without a baseline, with a data collection checklist.
- [ ] The idle attract loop is not tracked, because it runs before a session exists.

## 2026-12-15: In-store flow without tickets

- [x] Jewelry picks without registration; registration only for WhatsApp follow-ups.
- [x] **Show staff** full-screen card on the product page, recorded as `staff_card_shown`; kiosk QR screen says to show the piece to staff.
- [x] Removed phone in-store inquiries and try-ons, staff try-on scans, phone try-on confirmation and the Bought it / Didn't buy outcomes. Staff queue lists follow-ups only, with **Contacted** and **Cancel**.
- [x] KPIs, scorecard, journey, product table, customer pages and exports use Show staff instead of try-ons and purchases.
- [x] Checks: typecheck, lint, 92 unit tests, operations/experience/color-engine/discovery/analytics integration suites, build, and browser tests for operations, journey, photo catalog, kiosk and analytics.
- [ ] The Show staff button is on the product page only; photo-catalog picks (shown when there is no SKU match) have no product page, so they cannot be shown to staff yet.

## 2026-12-15 — Camera start waits for a usable face

- A test capture rejected all 17 frames as `pose`: the face was 16% of the frame wide, under the measurement's one-sixth minimum. The Analyze button had allowed the start because the face outline only followed the face and never checked it.
- `placement()` in `kiosk/preview-geometry.ts` now judges the tracked face against what the measurement accepts, with a margin (at least 20% of the frame wide and 30% tall, centered, clear of the edges). Analyze stays disabled, and the kiosk says "come closer", "move back", "center your face" or "bring your face into the frame", until the face is usable. The outline turns solid gold only then; the resting outline is dashed.
- Leaving that position during the 3-2-1 countdown cancels it. If the face tracker cannot load, the customer can still start as before.
- Checked: typecheck, lint, 93 unit tests (new placement test), build, and the camera, kiosk and journey browser tests. Not yet checked with a real face on the kiosk camera.


## 2026-12-15 — Remove unused features; staff confirm, lighting check, gold on the card

- **Removed:** the staff assist view, the phone's experience and relevance ratings, and the photo-catalog recommendations. Satisfaction now comes from the kiosk's 1–10 recommend answer; "Colors suit me" replaces relevance on the scorecard.
- **Database:** migration `202612150018_drop_unused_features` dropped 11 unused tables and 3 unused `RecommendationRun` columns on the live project, after their rows were exported to `backups/2026-12-15-dropped-tables/`. Analytics no longer reads sales, privacy erasure no longer touches the dropped tables, and the AI budget and monitor count only customer inference.
- **Staff confirmation:** a triple tap on the Show staff card records `staff_card_confirmed`. New metrics "Staff-confirmed sessions" and "Staff confirmation rate", plus a `Staff confirmed` column in the session export.
- **Lighting check:** the tracker judges the middle of the face; too bright or too dark holds Analyze with a hint.
- **Palette card:** shows the best gold under the season name.
- **Development database:** a test guard against the live project was added and then removed at the owner's direction (2026-12-16). Development and tests keep using the live project; test fixtures are uniquely named and never delete existing data.
- **Not yet verified on hardware:** the lighting thresholds are starting values, checked with unit tests on synthetic skin tones, not on the store's TV camera.

## 2026-12-16 — QR code as the reward for the kiosk survey

- The kiosk result screen locks the QR code until both questions are answered ("Question 1 of 2", "Question 2 of 2"), with a locked preview, the report's contents and "Free · no app · no sign-up". The kiosk resilience browser test covers the locked state, the retry after a failed handoff and the reveal.
- The hero figure has long straight black hair tucked behind the ear and a defined jawline.

## 2026-12-16 — One-page phone report

- Jewelry picks moved onto the report with swipeable category panels (necklaces and pendants, bracelets, earrings, rings); the old discover page redirects there. Tab taps are tracked (`jewelry-tab-*`).
- New "Tentang wajah Anda" section: undertone, depth, contrast and face shape in plain words.
- Unique, two-word palette names for all 16 seasons; the noisy eyebrow line is gone on the phone; layouts checked at 390 px and 320 px with no horizontal overflow.
- Checked: unit tests, color-engine and discovery integration tests, and the operations, journey and kiosk browser tests. The swiper (tab tap and sideways swipe) was checked with a one-off browser run on a season result; no permanent browser test covers it yet.
- Revised: the report opens with a conclusion (season, face chips, best colors, best gold, Share), followed by closed sections for jewelry, full palette and face. Share sends the conclusion card. The logo is centered on phones. Section openings are tracked (`report-section-*`). Checked: lint, 93 unit tests, build, and the operations, journey and kiosk-resilience browser tests. A one-off browser run checked layout at 390 px and 320 px (no overflow, logo centered, sections closed by default), the swiper, the share card, and the discover redirect opening the jewelry section.
- Compact conclusion: all 10 season colors appear as unnamed swatches (names stay in "Palet warna lengkap"), and the share card drops color names too. The jewelry section opens with the face-shape conclusion (e.g. "Wajah oval — hampir semua bentuk anting dan kalung cocok", marked as a camera estimate).
- Season reports: opening the jewelry section with a tap runs the picks automatically (no button press); link and page loads still never run one.
- Jewelry on season reports: a photo-only carousel for each category; tapping a piece opens a medal pop-up with its details (tracked as `jewelry-piece-open`). Checked with a one-off browser run at 390 px and 320 px: no overflow, the tiles, the pop-up and closing it. The store's demo catalog has at most one piece per category, so sideways scrolling with several pieces was not exercised.
- The medal pop-up is now the full product detail, with "Tunjukkan ke staf" as its button (records `show_staff`; staff triple-tap confirms). Checked in a one-off browser run: the medal opens, the staff card opens over it, and closing the staff card returns to the medal.
- Sign-up gate on the phone report: name, email, phone and a consent tick before anything opens. Enforced on the server (page, product page, recommendation API). The kiosk copy drops "no sign-up". Checked: lint, 93 unit tests, build, and the journey and operations browser tests (gate shown first, no result content, product page redirects, consent tick required).
- Face-shape styling sets (2026-12-17): 84 new pieces loaded into the live catalog with specs and face tags (migration `202612170019_product_face_shapes` applied). Picks now follow the season's gold, then the face the piece is styled for. Checked: lint, typecheck, 95 unit tests, build, color-engine integration tests, and a live-catalog run of all 16 seasons x 5 faces (80/80 give a full matching set).
- Face shape v2 (2026-12-17): the camera also estimates diamond and pear faces, with phone copy, jewelry tips and reasons in both languages. Checked: typecheck, 95 unit tests (new classifier cases), build, 112/112 season x face picks on the live catalog, and a one-off kiosk-to-phone run with a diamond face at 320 px (diamond set picked, tip shown, no overflow). Thresholds still need tuning with staff in UAT.
- Phone report without steps (2026-12-18): sign-up with a color teaser, then the result with all eight pieces, two per category. Covered by `tests/browser/season-pieces.spec.ts`, a unit test for the selection and the color-engine integration test. The integration files share a 15-connection database, so run them one or two at a time.
- English everywhere (2026-12-18): locale switched to `en-US` on the live organization, staff catalog, WhatsApp text and page title translated, 108 product names renamed (previous names in the local `backups/2026-12-18-english`). Browser tests now read the English screens.
- AI face explanations (2026-12-18): built for all eight pieces, with face-specific fact checks and a "Why it suits your face" section in the pop-up. Checked with simulated AI replies: lint, typecheck, 100 unit tests, build, color-engine and discovery integration tests, and the season-pieces and journey browser tests. **Not verified:** a real AI reply, because no OpenRouter key is configured.
- Jewelry by category (2026-12-19): a "best match first" layout was tried and removed at the owner's request; every category shows its two picks directly. The face box no longer ends with the gold sentence.
- First real AI sample (2026-12-19): 99 calls, USD 0.0052. After fixing the prompt (the model copied an example face shape), 322 of 360 texts (89%) passed the checks for 45 sample customers; 27 customers had all eight. Wait per customer: median 2.2 s, 90th percentile 4.9 s; 2 of 90 calls timed out at 6 s. Pearl names and ear/eye claims were fixed afterwards and not yet re-run with the real model.
- Shorter texts (2026-12-19): one sentence with one reason per piece, freer AI wording, one request for all eight. One real call for a single sample customer returned usable texts; the rejection rate of the new wording has not been measured.
- Plain-word AI facts (2026-12-19): 20 real calls, 158 of 160 texts passed, 19 of 20 customers had all eight, median wait 2.0 s, longest 3.9 s, no timeouts. Open: the gold sentence is nearly the same on every piece, and a few texts are illogical (for example a wide pendant giving a long face more length).
- Gold advice once (2026-12-20): the jewelry section shows the season's best and second gold in one line above the pieces; pop-ups and AI texts speak only about the design (AI texts mentioning coloring are rejected). Not yet confirmed with real AI calls.
- Fewer repeats and right long-face advice (2026-12-20): a season report shows only the best and second gold (never the third, even when stock is short); long faces are never told a piece adds length; a phrase repeated across one customer's texts gets the standard sentence. 20 real calls: 138 of 160 accepted, 9 of 20 customers with all eight, median 1.6 s.
- Stronger model trial (2026-12-20): Claude Haiku 5.5 (Anthropic) needs no temperature and thinking turned off; 20 real calls: 157 of 160 accepted, 17 of 20 customers with all eight, median 3.0 s, about USD 0.00045 per customer. Default model not switched yet.
- Model decision (2026-12-20): staying on Solar Mini 4.5 (owner decision, cost).
- Gold line in each pop-up (2026-12-21): a fixed line under the reason says whether the piece's gold is the customer's best or also goes well; written by the app, not the AI.
- Live jewelry picks fixed (2026-12-23): in production every palette color is still an unapproved sample, so it was left out, and the season and face shape were dropped with it. Live reports therefore showed five pieces with only a gold reason. The season and face shape are now kept; unapproved colors stay out. Covered by `tests/unit/production-palette.test.ts`, which runs in production mode.
