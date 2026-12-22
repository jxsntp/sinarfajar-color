# Database design baseline

The [Prisma schema](../prisma/schema.prisma) and versioned migrations implement the foundation model. Composite foreign keys include organization identity and enforce the store/device relationship for customer sessions. The development seed upserts two synthetic brands and two in-stock jewelry SKUs for Puri Mall. With `SUPABASE_SECRET_KEY` and `DEMO_STAFF_PASSWORD` set, it also creates the confirmed demo staff identity through the Auth admin API and provisions its profile and Sinar Fajar Organization Admin membership. Development, tests and CI use the hosted Supabase project; there is no local database stack.

| Records | Relationship and constraint |
|---|---|
| Organization, Store, Device, UserProfile, Membership | Devices belong to a store. Staff reads and writes require membership and applicable store scope. Enforce tenant isolation in database policies and server queries. |
| Brand, Product, ProductImage, Inventory | Inventory joins a product to its store. Preserve exact numeric prices and verified specifications. Product also holds its styling attributes (`jewelryType`, `shape`, `profile`, `direction`, `faceShapes` (the face shapes the piece is styled for; migration `202612170019_product_face_shapes`, an empty list by default), `hasStone`, `stoneColor`, `finish`, with `styleTags` as Kesan and `occasionTags` as Acara) and optional verified specifications (`collection`, `material`, `purity`, `size`, `lengthMm`, `widthMm`, `weightGrams`, `gemstones`, `productUrl`). Values use the standard keys in `src/domains/catalog/attributes.ts`; all are nullable (migration `202612110015_product_attributes`, which also makes `purity` optional). Season compatibility is never stored. |
| CustomerSession, Consent, ColorAnalysis, CustomerPreference | The originating session links the journey. Save approved derived palette, method version, source and uncertainty. Keep camera frames local. |
| MobileReportToken | Link the report to its originating session. Persist only the hash of a cryptographically random token with expiry and revocation metadata. Kiosk reset has a separate lifecycle. |
| RecommendationRun, RecommendationItem, AIModelConfig, PromptVersion | Associate displayed items with eligible catalog SKUs and capture ranking strategy, prompt, model and fallback. |
| InteractionEvent, Experiment, ExperimentAssignment, Feedback | Deduplicate by event ID. Preserve the originating session, channel, experiment assignment and relevant run or SKU. `InteractionEvent.target` (migration `202612100014_ui_interaction_target`) holds the control slug of a `ui_interaction` event and is null for every other event. |
| ProductInquiry, TryOn, Transaction, TransactionItem | Link verified staff and POS outcomes to the journey through scoped attribution. Reconcile returns and cancellations. |

All application tables have RLS enabled. The direct authenticated API can read only a user's own profile and memberships. Domain operations use the trusted server role and explicit tenant/store predicates. Auth identities live in Supabase's auth schema. Financial values use PostgreSQL NUMERIC. Partial unique indexes enforce one active kiosk session per device and one first human-visible open per session. See [development setup](SETUP.md) for migration and test commands.

## Phase 2 additions

Manufacturer, product weight, gemstone specifications, style/occasion tags, photos and per-store display location extend the catalog. CatalogAudit stores the staff actor, subject and before/after snapshots. PostgreSQL triggers increment the organization's catalog version on product, partner, photo or inventory changes, including writes outside the admin UI.

ActivationRequest binds a session-scoped request key to its preference hash and run. A unique run fingerprint covers normalized preferences, derived profile, ranking configuration, prompt version, experiment assignment and catalog revision. RecommendationRun and RecommendationItem hold the candidate set, returned ranking, published items, assigned and actual strategy, model, prompt, experiment variant and fallback category. InferenceAttempt records reservations, outcomes, reported tokens and actual cost when available. Missing cost stays null. The budget calculation retains its reservation when the provider's charge is unknown.

## Phase 3 customer records

CustomerSession carries an assisted flag and optional hashed cashier code with a short expiry. ColorAnalysis references the camera consent within the same tenant and session and stores only the manually selected tone, palette and coarse quality state. ProductInquiry distinguishes in-store from later contact; a later request stores the explicitly entered email. Try-on, feedback and marketing consent use their dedicated records.

### Removed tables (2026-12-15)

Migration `202612150018_drop_unused_features` drops the tables of removed features: `PhotoCatalogItem`, `Experiment`, `ExperimentAssignment`, `OperationalAlert`, `TryOn`, `Transaction`, `TransactionItem`, `SaleAdjustment`, `EvaluationCase`, `EvaluationResult` and `AIModelConfig`, and the `photoCandidateIds`, `photoPicks` and `modelConfigId` columns of `RecommendationRun`. `PromptVersion` stays because recommendation runs reference it. The rows were exported to the git-ignored `backups/2026-12-15-dropped-tables/` before the migration ran. Sections below that describe these tables are historical.

## Phase 4 operational and POS records

ProductInquiry and TryOn retain their Phase 3 identifiers and add fulfillment state, staff assignment and transition timestamps. The TryOn source, scan timestamp, staff confirmation and separate customer confirmation distinguish observed interaction from requests. Legacy confirmed try-ons backfill as completed.

Transaction supports verified but unmatched receipts. The store and external transaction reference jointly determine uniqueness. Purchased items retain exact recorded quantity and price and a recommendation-history match. SaleAdjustment holds idempotent refund and cancellation records under the original receipt. Inventory tracks the observation time of the latest accepted POS snapshot. OperationalAlert records notification type, store, subject, resolution and delivery attempts.

## Phase 5 analytics records

AnalyticsCampaign tags store sessions at start. AnalyticsDaily stores approved dated footfall and verified content by store and campaign segment. FinancialPeriod holds restricted monthly comparison inputs. Experiment records hold protocol, outcome, observation period, minimum sample and lifecycle fields. The legacy field value preserves Phase 3 data. PromptVersion has a database guard against rewriting content or deleting versions. EvaluationCase and EvaluationResult preserve reviewer, profile, expected SKUs, configuration, prompt, candidate list, model metrics and historical batch. New tables are restricted to server operations.


## Phase 6 retention and operations

Devices now have `expiresAt` and `lastSeenAt`. Synced inventory uses `posSyncedAt` and catalog count confirmation records `verifiedAt`. Hosted environments require bounded stock freshness. Existing inventory needs initial verification before it becomes eligible there.

The release migration creates `RateBucket`, `WebhookNonce`, `OperationMinute` and `PrivacyAudit`. RLS and grants deny Supabase API roles access to these tables. Rate-limit subjects and nonce keys are HMAC digests. Operation counts are minute buckets with fixed operation and outcome labels. Privacy audit records action, organization, store and time without retaining the deleted customer or report identifier.

Report erasure deletes linked customer records in a transaction and disconnects POS attribution. Transaction and adjustment amounts persist. The nullable inference-attempt reference preserves charge accounting without an originating customer relationship. Time-bounded retention never erases a still-valid unrevoked report. Daily quota and spending accounting include detached attempts. Before approving an application rollback after erasure is enabled, verify previous-client compatibility with detached rows. Use an isolated restore target when rehearsing backups.
 
## Versioned Phase 3 color data

ColorAnalysis retains the historical profile and CSS hex palette. New records can also store tone groups, a palette revision and immutable named swatch snapshot, uncertainty and calibration revision. Camera consent stays scoped to the same organization and customer session. MobileReportToken.handedOffAt gates rotation without replacing expiry or revocation.

Product.visibleColors holds optional verified appearance components and source evidence at SKU level. Catalog revisions change through the existing update trigger. RecommendationRun.colorContext snapshots the effective palette evidence and mobile overrides. Frames, landmarks, raw region values and continuous facial contrast are excluded from retail persistence.



## Local camera trial registration

A camera trial stores the three resolved swatches and the suggested metal in a labeled `ColorAnalysis.paletteSnapshot` envelope. Older palette snapshots remain arrays. `ColorAnalysis.colorStyle` records the customer-chosen style direction, `both`, `feminine` or `masculine`, and is null for legacy reports. A check constraint limits the values. The style is a customer preference and never an inference from the camera. `ColorAnalysis.metal` stores the metal chosen in the comparison, `yellow` or `white`, and `ColorAnalysis.engineCheck` stores whether the comparison `confirmed`, `split` or `overruled` a local camera trial. Both are null when not applicable and limited by check constraints. `CustomerRegistration` stores name, email and phone separately on a tenant-scoped session key under row-level security. Session erasure and retention delete the associated registration through the foreign key. Registration fields are excluded from analytics and recommendation provider inputs.

Migration `202612040013_signature_accent` is a data-only change: it sets the pilot organization's `accent` to burgundy `#861E2C` when it still holds the previous plum `#61394c`. A camera season result needs no schema change; it is stored in `ColorAnalysis.paletteSnapshot` as a camera trial with a `season` field. Since 13 December 2026 the envelope may also hold `face: { shape, method }`, the estimated face shape (`oval`, `round`, `square`, `heart` or `long`, method `face-shape-v1`; since 17 December 2026 also `diamond` or `pear`, method `face-shape-v2`, and both methods remain readable); no face measurements are stored. Method `season-16-v2` results confirmed by draping record the camera's agreement in the existing `ColorAnalysis.engineCheck` column. Earlier results keep `season-16-v1`.
