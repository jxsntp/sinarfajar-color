import Link from "next/link";
import type { customerList } from "@/domains/customers/sessions";

type Row = Awaited<ReturnType<typeof customerList>>["rows"][number];

const mark = (value: boolean | null, yes = "Yes", no = "No") =>
  value === null ? "—" : value ? yes : no;

/** One line per kiosk session: when, season, phone handoff, contact, and what they did with jewelry. */
export function CustomerRows({ rows, contactsVisible }: { rows: Row[]; contactsVisible: boolean }) {
  if (!rows.length) return <p>No customer sessions in this range.</p>;
  return (
    <div className="table-wrap">
      <table className="customer-table">
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">Season</th>
            <th scope="col">Colors suit them</th>
            <th scope="col">Phone</th>
            <th scope="col">Customer{contactsVisible ? "" : " (masked)"}</th>
            <th scope="col">Jewelry</th>
            <th scope="col"><span className="visually-hidden">Details</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                {row.time}
                <br />
                <small>{row.store}{row.assisted ? " · assisted" : ""}</small>
              </td>
              <td>
                {row.season ? (
                  <span className="season-cell">
                    <span className="season-dots" aria-hidden>
                      {row.season.colors.map((hex) => <i key={hex} style={{ background: hex }} />)}
                    </span>
                    {row.season.name}
                    {row.cameraCheck && <small>{row.cameraCheck}</small>}
                  </span>
                ) : (
                  <small>No result</small>
                )}
              </td>
              <td>{mark(row.suits)}</td>
              <td>
                {row.opened ? "Opened report" : row.qrShown ? "QR shown, not opened" : "—"}
              </td>
              <td>
                {row.contact ? (
                  <>
                    {row.contact.name}
                    <br />
                    <small>{row.contact.email}</small>
                    <br />
                    <small>{row.contact.phone}</small>
                  </>
                ) : (
                  <small>Not registered</small>
                )}
              </td>
              <td>
                {[
                  row.recommended && "Recommended",
                  row.clicked && "Opened a product",
                  row.inquiries && row.inquiries + " inquiry",
                  row.tryOns && row.tryOns + " try-on",
                  row.purchases && row.purchases + " purchase",
                  row.rating !== null && "Rated " + row.rating.toFixed(1) + "/5",
                ].filter(Boolean).join(" · ") || "—"}
              </td>
              <td>
                <Link href={"/dashboard/customers/" + row.id} aria-label={"Details for the session at " + row.time}>Details</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
