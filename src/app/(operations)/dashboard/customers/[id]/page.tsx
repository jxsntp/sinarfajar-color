import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageStaff } from "@/components/operations";
import { customerDetail } from "@/domains/customers/sessions";
import { HttpError } from "@/lib/http";

const idr = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const yesNo = (value: boolean | null, yes: string, no: string, unknown = "Not asked") => value === null ? unknown : value ? yes : no;

function Product({ p }: { p: { sku: string; name: string; photo: string | null } }) {
  return (
    <span className="product-chip">
      {p.photo ? <Image unoptimized src={p.photo} alt="" width={48} height={48} /> : <span className="product-chip-empty" aria-hidden />}
      <span><strong>{p.sku}</strong> {p.name}</span>
    </span>
  );
}

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const staff = await pageStaff("dashboard");
  const { id } = await params;
  const c = await customerDetail(staff, id).catch((error) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });
  return (
    <>
      <nav className="controls" aria-label="Management sections">
        <Link href="/dashboard/customers">Back to customers</Link>
      </nav>
      <div className="customer-head">
        <div>
          <h2>{c.contact ? c.contact.name : "Anonymous customer"}</h2>
          <p className="privacy-note">
            {c.time} · {c.store} · {c.device}{c.assisted ? " · staff-assisted" : ""}
          </p>
        </div>
        {c.season && (
          <div className="customer-season">
            <span className="season-dots" aria-hidden>
              {c.season.colors.map((hex) => <i key={hex} style={{ background: hex }} />)}
            </span>
            <strong>{c.season.name}</strong>
            <small>{c.season.local}</small>
          </div>
        )}
      </div>

      <div className="customer-grid">
        <section aria-labelledby="contact">
          <h3 id="contact">Contact</h3>
          {c.contact ? (
            <dl className="customer-facts">
              <dt>Name</dt><dd>{c.contact.name}</dd>
              <dt>Email</dt><dd>{c.contact.masked ? c.contact.email : <a href={"mailto:" + c.contact.email}>{c.contact.email}</a>}</dd>
              <dt>Phone</dt><dd>{c.contact.masked ? c.contact.phone : <a href={"tel:" + c.contact.phone}>{c.contact.phone}</a>}</dd>
              <dt>Registered</dt><dd>{c.registeredAt}</dd>
              <dt>Marketing</dt><dd>{yesNo(c.marketingOptIn, "Opted in", "Declined", "No opt-in — do not use for marketing")}</dd>
            </dl>
          ) : (
            <p>The customer did not register on their phone, so there are no contact details.</p>
          )}
          {c.contact?.masked && <p className="privacy-note">Your role sees contact details masked.</p>}
        </section>

        <section aria-labelledby="color">
          <h3 id="color">Color result</h3>
          {c.season ? (
            <dl className="customer-facts">
              <dt>Season</dt><dd>{c.season.name} ({c.season.local})</dd>
              <dt>How</dt><dd>{c.cameraCheck ?? "Camera estimate"}</dd>
              <dt>Colors suit them</dt><dd>{yesNo(c.suits, "Yes", "No", "Did not answer")}</dd>
              {c.gold && <><dt>Suggested gold</dt><dd>{c.gold}</dd></>}
              {c.method && <><dt>Method</dt><dd>{c.method}</dd></>}
            </dl>
          ) : (
            <p>No season was saved for this session.</p>
          )}
          {c.palette.length > 0 && (
            <ul className="customer-palette">
              {c.palette.map((s) => (
                <li key={s.hex}><i style={{ background: s.hex }} aria-hidden />{s.name}</li>
              ))}
            </ul>
          )}
          <p className="privacy-note">Camera consent: {yesNo(c.cameraConsent, "given", "declined", "not recorded")}. No photo is stored.</p>
        </section>

        {c.preferences && (
          <section aria-labelledby="preferences">
            <h3 id="preferences">Preferences</h3>
            <dl className="customer-facts">
              {c.preferences.category && <><dt>Category</dt><dd>{c.preferences.category}</dd></>}
              {c.preferences.style && <><dt>Style</dt><dd>{c.preferences.style}</dd></>}
              {c.preferences.occasion && <><dt>Occasion</dt><dd>{c.preferences.occasion}</dd></>}
              {c.preferences.maxBudget !== null && <><dt>Budget up to</dt><dd>{idr(c.preferences.maxBudget)}</dd></>}
            </dl>
          </section>
        )}
      </div>

      <section aria-labelledby="recommended">
        <h3 id="recommended">Recommended jewelry</h3>
        {c.recommendations.length ? c.recommendations.map((run) => (
          <div key={run.time + run.strategy} className="customer-run">
            <p className="privacy-note">{run.time} · {run.strategy}</p>
            <ol className="customer-products">
              {run.items.map((item) => (
                <li key={item.sku}>
                  <Product p={item} />
                  {item.clicked && <span className="tag">Opened</span>}
                  <small>{item.reason}</small>
                </li>
              ))}
            </ol>
          </div>
        )) : <p>No recommendations were requested.</p>}
      </section>

      {(c.inquiries.length > 0 || c.tryOns.length > 0 || c.purchases.length > 0) && (
        <section aria-labelledby="store">
          <h3 id="store">In the store</h3>
          <ul className="customer-products">
            {c.inquiries.map((i) => (
              <li key={"i" + i.sku + i.time}><Product p={i} /><span className="tag">Inquiry · {i.channel} · {i.state}</span><small>{i.time}</small></li>
            ))}
            {c.tryOns.map((t) => (
              <li key={"t" + t.sku + t.time}><Product p={t} /><span className="tag">Try-on · {t.confirmed ? "confirmed" : t.state}</span><small>{t.time}</small></li>
            ))}
          </ul>
          {c.purchases.map((sale) => (
            <div key={sale.reference} className="customer-run">
              <p><strong>Purchase {idr(sale.total)}</strong> · {sale.time} · receipt {sale.reference}</p>
              <ul className="customer-products">
                {sale.items.map((item) => (
                  <li key={item.sku}><Product p={item} /><small>× {item.quantity}{item.recommended ? " · was recommended" : ""}</small></li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {c.feedback.length > 0 && (
        <section aria-labelledby="feedback">
          <h3 id="feedback">Feedback</h3>
          <ul>
            {c.feedback.map((f) => <li key={f.time + f.subject}>{f.rating} / 5 for {f.subject} · {f.time}</li>)}
          </ul>
        </section>
      )}

      <section aria-labelledby="timeline">
        <h3 id="timeline">Timeline</h3>
        {c.timeline.length ? (
          <ol className="customer-timeline">
            {c.timeline.map((e, i) => (
              <li key={i}><time>{e.time}</time><span className="tag">{e.where}</span>{e.what}</li>
            ))}
          </ol>
        ) : <p>No recorded events.</p>}
      </section>
    </>
  );
}
