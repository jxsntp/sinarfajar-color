# Local development

Development, tests and CI use the hosted Supabase project; there is no local database stack (see [DECISIONS](DECISIONS.md), 4 December 2026). Use Node.js 22.13 or later and npm. Run these commands in the application root.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Before the first run, fill in `.env` from the Supabase dashboard:

- **Connect:** the session pooler string (port 5432) for both `DATABASE_URL` (add `&connection_limit=5`) and `DIRECT_URL`. The direct `db.<project-ref>.supabase.co` host is IPv6-only and unreachable from many networks. The transaction pooler (port 6543) is for Vercel; from a workstation it is several times slower per query.
- **Project Settings > API Keys:** the publishable key, and a secret key (`sb_secret_…`) as `SUPABASE_SECRET_KEY`. The secret key stays on developer machines and in CI secrets, never on Vercel or in the browser. Set `SUPABASE_STORAGE_KEY` to the same secret key to upload product photos.

Open `http://localhost:3000/kiosk`. Everything done locally (sessions, reports, events, catalog edits) is written to the shared database and shows in its analytics. `npm run db:migrate` changes the shared schema: apply only reviewed migrations. The seed only adds missing synthetic records and never overwrites existing rows.

## Staff and device setup

With `SUPABASE_SECRET_KEY` and `DEMO_STAFF_PASSWORD` set, `npm run db:seed` creates the confirmed account `staff@sinar-fajar.test` through the Auth admin API and makes it an Organization Admin for `sinar-fajar`. Sign in at `/login` using `sinar-fajar`, that email and the password from `.env`. Without those two settings the seed skips the account.

To create or promote an Organization Admin for `CLIENT_SLUG`, run `npm run admin:create -- <email>` with `ADMIN_PASSWORD` set in the environment for that command. A new account is created pre-confirmed; for an existing account the password is reset only when `ADMIN_PASSWORD` is set. The script needs `SUPABASE_SECRET_KEY`.

For other staff accounts, create the identity in Supabase Auth. Use its verified UUID to provision a profile and membership in a trusted database administration session. Replace the parameters in this transaction with the approved identity, organization slug and role. A store manager or sales associate also needs the assigned store ID. Organization-wide roles require a null store. Provision a platform administrator separately by setting the trusted profile flag.

```sql
BEGIN;
INSERT INTO "UserProfile" (id, "updatedAt")
VALUES (:auth_user_id, now()) ON CONFLICT DO NOTHING;
INSERT INTO "Membership" (id, "organizationId", "userId", "storeId", role, "updatedAt")
SELECT gen_random_uuid(), id, :auth_user_id, :store_id, :role::"StaffRole", now()
FROM "Organization" WHERE slug = :organization_slug;
COMMIT;
```

On `http://localhost:3000/kiosk` in development, the kiosk connects itself: the first visit registers a "Local development kiosk" device in the client's first store and stores its key in an HTTP-only cookie, so no device key is needed. This only happens with `APP_ENV=development` on a loopback host (`localhost`, `127.0.0.1`, `[::1]`); set `LOCAL_KIOSK_AUTOCONNECT=false` to turn it off. Hosted kiosks, and any other address such as a LAN IP, still need a device key.

Sign in at `/login`. An organization administrator manages kiosks and POS devices in `/admin`: register, rename, issue a new key, or revoke. A key is shown once. Either enter it under the device connection control at `/kiosk`, or open `/admin` on the kiosk's own browser and choose "Use this browser as this kiosk". Staff authorization checks Supabase Auth and the current membership on each protected request. Sign-in keeps the Supabase access token and refresh token in HTTP-only cookies for 12 hours. `src/proxy.ts` renews the access token shortly before it expires, so staff stay signed in through a shift. Sign in again after 12 hours, after signing out, or when Supabase revokes the session.

## Verification

```powershell
npm test
npm run test:integration
npm run lint
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

On Windows, the app can keep running while `npm run build` regenerates Prisma Client. A Next.js process started before the Windows engine fix needs one restart to release the generated library.

The integration and browser suites run against the Supabase project in `.env` and need `SUPABASE_SECRET_KEY`, because hosted Auth requires email confirmation: test staff identities are created pre-confirmed through the Auth admin API. Each run adds uniquely named fixtures (devices, sessions, products, events and `@example.test` staff accounts) to that project and deletes nothing. Browser tests start the production build on port 3308. An installed Edge browser can be used with `PLAYWRIGHT_CHANNEL=msedge`. Unit tests require no database.

CI reads the same settings from the repository secrets `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`. Without them it runs only the unit tests, lint, typecheck and build. CI checks migration status but never applies migrations.

## Catalog and discovery configuration

The admin catalog supports an existing tenant-prefixed photo object or a raster upload up to 4 MiB. Provision the public `product-photos` bucket, restrict uploads to the trusted server and set `SUPABASE_STORAGE_KEY` in that environment. Only public product photography belongs in this bucket.

Rules are the initial ranking strategy. To enable paid mobile inference in an approved environment, configure the server-side `OPENROUTER_API_KEY`, comma-separated `OPENROUTER_MODELS` and `OPENROUTER_PROVIDERS`. Then select the model and provider and save the OpenRouter strategy in `/admin/ai-lab`. The example environment lists timeout, output token ceiling, attempt limit, provider price ceilings, per-run spend and daily organization budgets. Apply an upstream credit limit to the deployment key. The automated tests use synthetic provider responses.

### Try the photo-only catalog

`npm run catalog:samples` loads the 24 Sinar Fajar sample products from `prisma/sample-products` (photos uploaded to `product-photos`, attributes from the client table or visible in the photo). It never overwrites a product code that already exists and creates no price or stock: enter those per store in `/admin/catalog` (Harga, Stok tersedia) before the products can be recommended.

Open `/admin/catalog/photos` as an organization admin, choose the kiosk's store, and upload one design per image. Use the AI tag option if configured, then review the apparent metal, up to three accent colors, shape and style before publishing. Use at least one photo in each of the four categories to test the full mobile selection. Scan a QR created by the localhost camera trial, register with three fields and activate recommendations. A photo selection shows styling information. Staff can confirm commercial details separately.

For live vision suggestions, add the server-side `OPENROUTER_API_KEY`, a vision-capable `OPENROUTER_VISION_MODEL` and its `OPENROUTER_VISION_PROVIDER`. Include the model and provider in `OPENROUTER_MODELS` and `OPENROUTER_PROVIDERS`. The approved endpoint must accept image inputs and structured responses within the configured routing and budget limits. For AI ranking on the phone, save an approved OpenRouter strategy in **AI laboratory**. Photo review and rules ranking also work with manually entered tags.

## Phase 3 kiosk and mobile setup

Set `REPORT_ORIGIN` to the storefront's trusted public HTTPS origin in UAT or production. The development default is `http://localhost:3000`; a phone cannot open a loopback link from another device. Keep the deployed origin out of request-derived host headers. Report validity defaults to the proposed 30 days and remains configurable through `REPORT_TTL_DAYS`. In-store requests are accepted for two hours from kiosk start; later contact remains available through the report. Browser tests use a dedicated loopback origin on port 3308.

An approved HTTPS social profile can be configured with `PUBLIC_SOCIAL_URL`. The mobile ranking experiment assigns eligible sessions 1:1 when a tenant selects OpenRouter and both the model and provider are approved. `ENABLE_MOBILE_EXPERIMENT=false` keeps the configured strategy without random assignment.

The kiosk camera quality check uses a guided face region and an optional gray reference. Exposure compensation and color-temperature controls appear when the device browser reports support. Automated classification requires specialist validation. The implementation uses browser camera and canvas APIs. Report cards only include brand and selected palette; the camera feed is independent of the share-card canvas.

## Phase 4 POS and inventory setup

The `/staff` portal accepts camera scans or keyboard scanner input. Camera scanning requires a secure browser origin. Add a catalog barcode in product administration, or print a project QR containing `sinar-fajar:sku:SKU`. Cashiers record or import the receipt before linking it with the separate QR displayed in the customer's private report. A valid cashier code expires in 15 minutes. `ATTRIBUTION_WINDOW_MINUTES` defaults to 180 minutes from kiosk start to sale time.

*Since 12 December 2026 there is no staff page for this:* `/staff/sales` was removed, and sales reach the app through `POST /api/operations/pos` (for example from n8n or the POS). The mock adapter is for test data and its records are labeled. The CSV adapter accepts the following columns:

```csv
type,externalRef,occurredAt,currency,total,sku,quantity,unitPrice,checkoutCode,adjustmentRef,amount
sale,RECEIPT-001,2026-11-26T08:00:00Z,IDR,250000.00,DEMO-A01,1,250000.00,,,
refund,RECEIPT-001,2026-11-26T08:10:00Z,,,,,,,REFUND-001,50000.00
```

Group one row per line item by a shared external reference, store, sale timestamp, currency and total. Sum of line amounts must equal the gross total. Use `cancel` with a unique adjustment reference to reverse the remaining balance. Preview parses groups; commit validates live catalog and sales data and reports a result per group. An expired optional cashier code leaves a valid sale unmatched for reconciliation. Inventory snapshots affect previously configured store/SKU rows and ignore older observations. Import or POS integrations must keep prices and stock authoritative independently.

Internal alerts remain active without an automation provider. Optional server-side delivery uses `OPS_N8N_WEBHOOK` and `OPS_N8N_TOKEN`. A scheduler can call the dispatch action on `/api/operations/alerts` with `OPS_JOB_TOKEN` as its bearer and a store ID in the body. Configure the n8n webhook to deduplicate by alert ID. Payloads contain alert identifiers, type, store and time. Failed handoffs can retry after their lease.

### External POS and inventory blockers

Obtain the vendor and approved API version, sandbox and server-side credentials, authorized webhook or export mechanism, store and SKU mappings, timestamp and transaction ID semantics, line item and discount/tax rules, refund and cancellation formats, inventory source and freshness agreement, and approved reconciliation examples. Confirm actual scanner hardware, labels and approved automation credentials in UAT.

## Phase 5 reporting setup

Use the management dashboard for distinct-session reporting. The `/dashboard/inputs` page was removed on 12 December 2026; approved aggregate inputs can still be sent to `/api/analytics/inputs`. Campaigns tag future sessions at the store. Enter disjoint segment counts for store dates with both opening and ongoing trade, and keep source references for each observation. Enter a comparable control and source before interpreting incremental contribution. Use CSV-backed sale records with verified store, receipt and refund provenance. Mock transactions remain visible in operations but are excluded from management sales evidence.

Publish new prompt versions in `/admin/ai-lab` and activate a chosen version through ranking settings. Set the approved OpenRouter model and provider before running a paid synthetic comparison or starting mobile B/C enrollment. Local tests use mocked provider responses. Record sample size, follow-up period, intent-to-treat outcome and comparable staffing, placement and promotions in the experiment protocol. 

