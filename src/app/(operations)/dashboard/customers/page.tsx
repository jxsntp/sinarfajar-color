import Link from "next/link";
import { pageStaff } from "@/components/operations";
import { analyticsChoices, defaultFilters } from "@/domains/analytics/report";
import { customerFilter, customerList } from "@/domains/customers/sessions";
import { CustomerRows } from "./customer-rows";

export default async function Customers({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await pageStaff("dashboard");
  const query = Object.fromEntries(
    Object.entries(await searchParams).filter(([, value]) => typeof value === "string" && value !== ""),
  ) as Record<string, string>;
  const parsed = customerFilter.safeParse({ ...defaultFilters(), ...query });
  const filter = parsed.success ? parsed.data : customerFilter.parse(defaultFilters());
  const [choices, list] = await Promise.all([analyticsChoices(staff), customerList(staff, filter)]);
  const pageLink = (page: number) => "?" + new URLSearchParams({ ...query, page: String(page) });
  return (
    <>
      <nav className="controls" aria-label="Management sections">
        <Link href="/dashboard">Back to dashboard</Link>
      </nav>
      <h2>Customers</h2>
      <p className="privacy-note">
        Every kiosk session, newest first. Contact details are the ones the customer entered on their phone to see
        jewelry recommendations. {list.contactsVisible
          ? "Use them only to serve that customer; marketing needs the separate marketing opt-in shown on each customer."
          : "Your role sees contact details masked."}
      </p>
      <form className="form-grid insight-filters" aria-label="Customer filters">
        <label>
          From
          <input name="from" type="date" defaultValue={filter.from} required />
        </label>
        <label>
          To
          <input name="to" type="date" defaultValue={filter.to} required />
        </label>
        <label>
          Store
          <select name="store" defaultValue={filter.store ?? ""}>
            <option value="">All authorized stores</option>
            {choices.stores.map((store) => (
              <option key={store.id} value={store.id}>{store.name}</option>
            ))}
          </select>
        </label>
        <label>
          Registered
          <select name="registered" defaultValue={filter.registered ?? ""}>
            <option value="">Everyone</option>
            <option value="yes">Registered on phone</option>
            <option value="no">Not registered</option>
          </select>
        </label>
        {list.contactsVisible && (
          <label>
            Name, email or phone
            <input name="q" type="search" defaultValue={filter.q ?? ""} maxLength={100} />
          </label>
        )}
        <button type="submit" className="action insight-button">Show customers</button>
      </form>
      {!parsed.success && <p role="alert">Choose a valid date range. Showing the last 7 days.</p>}
      <p>
        <strong>{list.total}</strong> sessions · <strong>{list.registered}</strong> registered on their phone
      </p>
      <CustomerRows rows={list.rows} contactsVisible={list.contactsVisible} />
      {list.pages > 1 && (
        <nav className="controls" aria-label="Customer pages">
          {list.page > 1 && <Link href={pageLink(list.page - 1)}>Newer</Link>}
          <span>Page {list.page} of {list.pages}</span>
          {list.page < list.pages && <Link href={pageLink(list.page + 1)}>Older</Link>}
        </nav>
      )}
    </>
  );
}
