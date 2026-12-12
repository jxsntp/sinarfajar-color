import Link from "next/link";
import { pageStaff } from "@/components/operations";
import { stockedLines } from "@/domains/inventory/stock";
import { saleCount } from "@/domains/transactions/sales";
import {
  analyticsChoices,
  analyticsReport,
  canSeeFinance,
  defaultFilters,
  filters,
} from "@/domains/analytics/report";
import type { Metric } from "@/domains/analytics/metrics";
import { journey, scorecard, type ScoreRow } from "@/domains/analytics/scorecard";
import { customerList } from "@/domains/customers/sessions";
import { activeProducts } from "@/domains/catalog/products";
import { HttpError } from "@/lib/http";
import { TrendChart } from "./charts";
import { ProductTable } from "./products";
import { CustomerRows } from "./customers/customer-rows";
import { CatalogGallery } from "./catalog-gallery";
import { controlUsage, type ControlUsage } from "@/domains/analytics/interactions";

const percentage = (n: number | null) =>
  n === null
    ? "Unavailable"
    : new Intl.NumberFormat("en", {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(n);
const number = (n: number) =>
  new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(n);
function display(m: Metric) {
  if (m.value === null) return "Unavailable";
  if (m.unit === "rate") return percentage(m.value);
  if (m.unit === "USD")
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 6,
    }).format(m.value);
  return (
    (m.unit === "IDR" ? "IDR " : "") +
    number(m.value) +
    (m.unit === "score" ? " / 5" : "")
  );
}
const scoreValue = (row: ScoreRow) =>
  row.value === null ? "—" : row.unit === "rate" ? percentage(row.value) : number(row.value) + " / 5";
const scoreTarget = (row: ScoreRow) =>
  "Target ≥ " + (row.unit === "rate" ? percentage(row.target) : row.target + " / 5");
const statusText = { met: "On target", below: "Below target", unavailable: "No data yet" };
const reports = ["kpis", "product", "ranked", "quality", "experiments"];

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
  const [choices, stock, sales, products, recent] = await Promise.all([
    analyticsChoices(staff),
    stockedLines(staff),
    saleCount(staff),
    activeProducts(staff.organizationId),
    customerList(staff, { from: current.from, to: current.to, store: parsed.success ? parsed.data.store : undefined, page: 1 }),
  ]);
  let report: Awaited<ReturnType<typeof analyticsReport>> | undefined;
  let usage: ControlUsage[] = [];
  let message = parsed.success
    ? ""
    : "Choose a valid date range of up to 92 days.";
  if (parsed.success) {
    try {
      [report, usage] = await Promise.all([analyticsReport(staff, parsed.data), controlUsage(staff, parsed.data)]);
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      message =
        error.code === "analytics_window_too_large"
          ? "Narrow the date or store selection to load this cohort."
          : "This store or campaign is unavailable for your account.";
    }
  }
  const value = (key: string) =>
    typeof query[key] === "string" ? String(query[key]) : "";
  const download = new URLSearchParams(
    Object.entries(current).filter(
      (pair): pair is [string, string] => typeof pair[1] === "string",
    ),
  );
  const customerQuery = new URLSearchParams({ from: current.from, to: current.to, ...(parsed.success && parsed.data.store ? { store: parsed.data.store } : {}) });
  const scores = report ? scorecard(report.metrics) : [];
  const steps = report ? journey(report.metrics) : [];
  const moreFilters = ["campaign", "brand", "category", "assisted", "variant"].some((key) => value(key));
  return (
    <>
      <nav className="controls" aria-label="Management sections">
        <Link href={"/dashboard/customers?" + customerQuery}>Customers</Link>
        {canSeeFinance(staff) && (
          <>
            <Link href="/staff/sales">Store operations and reconciliation</Link>
            <Link href="/dashboard/inputs">
              Approved data and financial evaluation
            </Link>
          </>
        )}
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
            <label>
              Assigned variant
              <select name="variant" defaultValue={value("variant")}>
                <option value="">All arms</option>
                {[
                  "B",
                  "C",
                  "rules",
                  "openrouter",
                  "palette-first",
                  "metals-first",
                ].map((arm) => (
                  <option key={arm}>{arm}</option>
                ))}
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
          <details>
            <summary>Daily counts in table form</summary>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Kiosk starts</th>
                  <th>Mobile opens</th>
                </tr>
              </thead>
              <tbody>
                {report.trend.map((d) => (
                  <tr key={d.day}>
                    <td>{d.day}</td>
                    <td>{d.kiosk}</td>
                    <td>{d.open}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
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
      <CatalogGallery products={products} />
      {report && (
        <>
          <ProductTable data={report.products} photos={Object.fromEntries(products.map((p) => [p.id, p.photo]))} />
          <h2>Customer funnel and marketing</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>Value</th>
                  <th>Coverage</th>
                </tr>
              </thead>
              <tbody>
                {report.metrics.map((m) => (
                  <tr key={m.label}>
                    <th scope="row">{m.label}</th>
                    <td>{display(m)}</td>
                    <td>
                      {m.value === null
                        ? m.missing
                        : m.denominator !== undefined
                          ? m.numerator + " / " + m.denominator
                          : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="privacy-note">
            A share records initiation. A social click records the outbound
            action. Verified content comes from approved independent records.
          </p>
          <h2>Controlled experiments</h2>
          <p>
            Comparisons use original assignment and completed observation
            windows. Intervals show uncertainty and do not establish a winner
            automatically.
          </p>
          {report.experiments.length ? (
            report.experiments.map((plan) => (
              <details key={plan.id} open={plan.state === "RUNNING"}>
                <summary>
                  {plan.name} · v{plan.version} · {plan.state.toLowerCase()}
                </summary>
                <p>
                  {plan.minimumPerArm === null
                    ? "Legacy assignment has no approved sample target."
                    : plan.sampleReady
                      ? "Prespecified sample size reached."
                      : "Prespecified sample size has not been reached."}{" "}
                  Window {plan.observationDays ?? 7} days.
                </p>
                <ul>
                  {plan.groups.map((g) => (
                    <li key={g.arm}>
                      {g.arm} · {g.assigned} assigned · {g.mature} mature ·{" "}
                      {g.fallback} fallbacks · {g.actualRules} rules and{" "}
                      {g.actualOpenRouter} model sessions
                    </li>
                  ))}
                </ul>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Outcome</th>
                        <th>{plan.groups[0].arm}</th>
                        <th>{plan.groups[1].arm}</th>
                        <th>Difference (pp)</th>
                        <th>Relative uplift</th>
                        <th>95% difference interval (pp)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.outcomes.map((row) => (
                        <tr key={row.key}>
                          <th scope="row">
                            {row.key.replaceAll("_", " ")}
                            {row.primary
                              ? " · primary"
                              : row.diagnostic
                                ? " · diagnostic"
                                : ""}
                          </th>
                          <td>
                            {row.baseline.total
                              ? row.baseline.successes +
                                " / " +
                                row.baseline.total +
                                " (" +
                                percentage(
                                  row.baseline.successes / row.baseline.total,
                                ) +
                                ")"
                              : "Unavailable"}
                          </td>
                          <td>
                            {row.treatment.total
                              ? row.treatment.successes +
                                " / " +
                                row.treatment.total +
                                " (" +
                                percentage(
                                  row.treatment.successes / row.treatment.total,
                                ) +
                                ")"
                              : "Unavailable"}
                          </td>
                          <td>
                            {row.absolute === null
                              ? "Unavailable"
                              : number(row.absolute * 100)}
                          </td>
                          <td>{percentage(row.uplift)}</td>
                          <td>
                            {row.interval
                              ? row.interval
                                  .map((x) => number(x * 100))
                                  .join(" to ")
                              : "Unavailable"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))
          ) : (
            <p>No experiment assignments are available.</p>
          )}
          <h2>Data quality</h2>
          <dl className="ops-metrics">
            {Object.entries(report.diagnostics).map(([key, value]) => (
              <div key={key}>
                <dt>{key.replace(/([A-Z])/g, " $1").toLowerCase()}</dt>
                <dd>
                  {typeof value === "boolean" ? (value ? "Yes" : "No") : value}
                </dd>
              </div>
            ))}
          </dl>
          <nav aria-label="CSV exports">
            {reports.map((section) => (
              <a
                key={section}
                href={
                  "/api/analytics/export?" +
                  download.toString() +
                  "&section=" +
                  section
                }
              >
                Export {section} CSV
              </a>
            ))}
          </nav>
        </>
      )}
      {report && (
        <section aria-labelledby="control-usage">
          <h2 id="control-usage">Most used controls</h2>
          {usage.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Control</th>
                    <th scope="col">Where</th>
                    <th scope="col">Presses</th>
                    <th scope="col">Sessions</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.map((row) => (
                    <tr key={row.channel + row.target}>
                      <td>{row.name}</td>
                      <td>{row.channel === "KIOSK" ? "Kiosk" : "Phone"}</td>
                      <td>{row.presses}</td>
                      <td>{row.sessions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No control presses recorded in this range.</p>
          )}
        </section>
      )}
      <dl className="ops-metrics">
        <div>
          <dt>Catalog products</dt>
          <dd>{products.length}</dd>
        </div>
        <div>
          <dt>In-stock product lines</dt>
          <dd>{stock}</dd>
        </div>
        <div>
          <dt>Recorded sales</dt>
          <dd>{sales}</dd>
        </div>
      </dl>
    </>
  );
}
