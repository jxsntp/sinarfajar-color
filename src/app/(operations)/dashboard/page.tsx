import Link from "next/link";
import { pageStaff } from "@/components/operations";
import {
  analyticsChoices,
  analyticsReport,
  defaultFilters,
  filters,
} from "@/domains/analytics/report";
import { journey, scorecard, type ScoreRow } from "@/domains/analytics/scorecard";
import { customerList } from "@/domains/customers/sessions";
import { activeProducts } from "@/domains/catalog/products";
import { HttpError } from "@/lib/http";
import { TrendChart } from "./charts";
import { ProductTable } from "./products";
import { CustomerRows } from "./customers/customer-rows";

const percentage = (n: number | null) =>
  n === null
    ? "Unavailable"
    : new Intl.NumberFormat("en", {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(n);
const number = (n: number) =>
  new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(n);
const scoreValue = (row: ScoreRow) =>
  row.value === null ? "—" : row.unit === "rate" ? percentage(row.value) : number(row.value) + " / 5";
const scoreTarget = (row: ScoreRow) =>
  "Target ≥ " + (row.unit === "rate" ? percentage(row.target) : row.target + " / 5");
const statusText = { met: "On target", below: "Below target", unavailable: "No data yet" };
/** Everything that is not on the dashboard itself is one click away as a CSV. */
const exports = [
  { section: "sessions", label: "Customer sessions", detail: "One row per kiosk visit: season, camera agreement, face shape, QR scan, registration, clicks, requests, outcome and survey scores. No names or contact details." },
  { section: "events", label: "Event log", detail: "Every tracked kiosk, phone and staff event with its time, product and rank." },
  { section: "requests", label: "Requests and outcomes", detail: "Every inquiry, follow-up and try-on with response times and whether the customer bought." },
  { section: "feedback", label: "Survey answers", detail: "Every 1-10 recommend score and phone rating." },
  { section: "kpis", label: "All KPI metrics", detail: "Every funnel and marketing metric with its numerator, denominator and missing data." },
  { section: "daily", label: "Daily counts", detail: "Kiosk starts and mobile opens per day." },
  { section: "product", label: "Product performance", detail: "Recommendations, views, clicks, times shown to staff and follow-ups per product." },
  { section: "ranked", label: "Recommendation log", detail: "Every recommended product with its rank, strategy, impressions and clicks." },
  { section: "controls", label: "Button and control usage", detail: "How often each kiosk and phone control was pressed." },
  { section: "quality", label: "Data quality checks", detail: "Coverage and consistency checks behind the numbers." },
] as const;

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await pageStaff("dashboard");
  const query = Object.fromEntries(
    Object.entries(await searchParams).filter(([, value]) => value !== ""),
  );
  const inputs = defaultFilters();
  const parsed = filters.safeParse({ ...inputs, ...query });
  const current = parsed.success ? parsed.data : inputs;
  // The report does not depend on the other loads, so all four run at the same time.
  const reportLoad: Promise<Awaited<ReturnType<typeof analyticsReport>> | HttpError | undefined> = parsed.success
    ? analyticsReport(staff, parsed.data).catch((error: unknown) => {
        if (error instanceof HttpError) return error;
        throw error;
      })
    : Promise.resolve(undefined);
  const [choices, products, recent, loaded] = await Promise.all([
    analyticsChoices(staff),
    activeProducts(staff.organizationId),
    customerList(staff, { from: current.from, to: current.to, store: parsed.success ? parsed.data.store : undefined, page: 1 }),
    reportLoad,
  ]);
  const report = loaded instanceof HttpError ? undefined : loaded;
  const message = !parsed.success
    ? "Choose a valid date range of up to 92 days."
    : loaded instanceof HttpError
      ? loaded.code === "analytics_window_too_large"
        ? "Narrow the date or store selection to load this cohort."
        : "This store or campaign is unavailable for your account."
      : "";
  const value = (key: string) =>
    typeof query[key] === "string" ? String(query[key]) : "";
  const download = new URLSearchParams(
    Object.entries(current).filter(
      (pair): pair is [string, string] => typeof pair[1] === "string",
    ),
  );
  const customerQuery = new URLSearchParams({ from: current.from, to: current.to, ...(parsed.success && parsed.data.store ? { store: parsed.data.store } : {}) });
  // Archived products (old demo and test pieces) stay out of the dashboard; their history is in the exports.
  const photos = Object.fromEntries(products.map((p) => [p.id, p.photo]));
  const scores = report ? scorecard(report.metrics) : [];
  const steps = report ? journey(report.metrics) : [];
  const moreFilters = ["campaign", "brand", "category", "assisted"].some((key) => value(key));
  return (
    <>
      <nav className="controls" aria-label="Management sections">
        <Link href={"/dashboard/customers?" + customerQuery}>Customers</Link>
      </nav>
      <form
        className="form-grid insight-filters"
        aria-label="Analytics filters"
      >
        <label>
          From
          <input name="from" type="date" defaultValue={current.from} required />
        </label>
        <label>
          To
          <input name="to" type="date" defaultValue={current.to} required />
        </label>
        <label>
          Store
          <select name="store" defaultValue={value("store")}>
            <option value="">All authorized stores</option>
            {choices.stores.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="action insight-button">
          Apply filters
        </button>
        <details className="more-filters" open={moreFilters}>
          <summary>More filters</summary>
          <div className="form-grid">
            <label>
              Campaign
              <select name="campaign" defaultValue={value("campaign")}>
                <option value="">All cohorts</option>
                <option value="opening">Grand opening campaigns</option>
                <option value="ongoing">Ongoing operations</option>
                {choices.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Brand
              <select name="brand" defaultValue={value("brand")}>
                <option value="">All brands</option>
                {choices.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Category
              <select name="category" defaultValue={value("category")}>
                <option value="">All categories</option>
                {choices.categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Assistance
              <select name="assisted" defaultValue={value("assisted")}>
                <option value="">All sessions</option>
                <option value="assisted">Staff-assisted</option>
                <option value="self">Self-service</option>
              </select>
            </label>
          </div>
        </details>
      </form>
      <p className="privacy-note">
        Store dates use Jakarta time. Brand and category apply to product-linked
        outcomes. Store-level funnel stages retain the full eligible cohort.
      </p>
      {message && <p role="alert">{message}</p>}
      {report && (
        <>
          <section aria-labelledby="scorecard">
            <h2 id="scorecard">Pilot KPI scorecard</h2>
            <p className="privacy-note">
              Proposed pilot targets from the project context. Grand opening{" "}
              <strong>{report.cohort.opening}</strong> · ongoing{" "}
              <strong>{report.cohort.ongoing}</strong> sessions.
            </p>
            <ul className="scorecard">
              {scores.map((row) => (
                <li key={row.title} className={"score score-" + row.status + (row.primary ? " score-primary" : "")}>
                  <span className="score-title">{row.title}</span>
                  <strong className="score-value">{scoreValue(row)}</strong>
                  <span className="score-target">{scoreTarget(row)}</span>
                  <span className="score-status">{statusText[row.status]}</span>
                  <span className="score-basis">
                    {row.value !== null && row.denominator !== undefined
                      ? row.numerator + " of " + row.denominator + " sessions"
                      : row.note}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="journey">
            <h2 id="journey">Customer journey</h2>
            <ol className="journey">
              {steps.map((step, i) => (
                <li key={step.title} data-stage={step.stage} className={i === 0 || steps[i - 1].stage !== step.stage ? "journey-stage-start" : undefined}>
                  <span className="journey-stage">{step.stage}</span>
                  <span className="journey-title">{step.title}</span>
                  <span className="journey-bar" aria-hidden>
                    <i style={{ width: Math.max(step.share ?? 0, step.value ? 0.01 : 0) * 100 + "%" }} />
                  </span>
                  <span className="journey-count">
                    {step.value === null ? "Unavailable" : step.value}
                    {step.share !== null && i > 0 && <small> · {percentage(step.share)}</small>}
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <TrendChart data={report.trend} />
        </>
      )}
      <section aria-labelledby="recent-customers">
        <h2 id="recent-customers">Recent customers</h2>
        <p className="privacy-note">
          {recent.total} sessions in this range, {recent.registered} registered on their phone.{" "}
          <Link href={"/dashboard/customers?" + customerQuery}>See all customers</Link>
        </p>
        <CustomerRows rows={recent.rows.slice(0, 8)} contactsVisible={recent.contactsVisible} />
      </section>
      {report && (
        <ProductTable data={{ ...report.products, products: report.products.products.filter((p) => p.id in photos) }} photos={photos} />
      )}
      {report && (
        <section aria-labelledby="exports">
          <h2 id="exports">Exports and logs</h2>
          <p className="privacy-note">
            Detailed numbers for the selected dates and stores, as CSV files for Excel or Google Sheets.
          </p>
          <ul className="export-list">
            {exports.map(({ section, label, detail }) => (
              <li key={section}>
                <a href={"/api/analytics/export?" + download.toString() + "&section=" + section}>{label}</a>
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
