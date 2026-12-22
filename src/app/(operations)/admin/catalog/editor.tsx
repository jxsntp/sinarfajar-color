"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ColorFields } from "./color-fields";
import type { VisibleColor } from "@/domains/catalog/visible-colors";
import {
  categoryOptions, directionOptions, faceShapeOptions, finishOptions, goldColorOptions, labelOf, materialOptions, occasionOptions,
  profileOptions, puritySuggestions, shapeOptions, stoneColorOptions, styleOptions, typeOptions,
} from "@/domains/catalog/attributes";

/** One product as the form shows it. Empty strings mean "not filled in". */
export type ProductRow = {
  sku: string; barcode: string; name: string; collection: string; archived: boolean;
  brand: string; manufacturer: string;
  category: string; jewelryType: string; goldColor: string; shape: string; profile: string; direction: string;
  hasStone: "" | "true" | "false"; stoneColor: string; finish: string;
  styleTags: string[]; occasionTags: string[]; faceShapes: string[];
  material: string; purity: string; size: string; lengthMm: string; widthMm: string; weightGrams: string; gemstones: string;
  price: string; onHand: string; displayLocation: string; productUrl: string; photoPath: string;
  visibleColors: VisibleColor[];
};
type Partner = { id: string; name: string };
type Option = { value: string; label: string };

const errors: Record<string, string> = {
  duplicate_sku: "This product code is already in use.",
  price_required_for_stock: "Enter a price before adding stock or a display location.",
  invalid_request: "Some fields are not valid. Please check them.",
  invalid_photo_size: "The photo is too large (4 MB maximum).",
  unsupported_photo: "Use a JPG, PNG or WebP photo.",
  storage_unconfigured: "Photo storage is not set up.",
};
const explain = (code: string) => errors[code] ?? "Could not save (" + code + ").";

function Select({ name, label, options, value, required, hint, onChange }: {
  name: string; label: string; options: readonly Option[]; value: string; required?: boolean; hint?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <label>
      {label}{required ? " *" : ""}
      <select name={name} defaultValue={value} required={required} onChange={(e) => onChange?.(e.target.value)}>
        <option value="">{required ? "Choose…" : "Not set"}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        {/* A value outside the standard list (for example from an older import) stays selectable. */}
        {value && !options.some((o) => o.value === value) && <option value={value}>{value}</option>}
      </select>
      {hint && <small>{hint}</small>}
    </label>
  );
}
function Choices({ name, legend, options, selected }: {
  name: string; legend: string; options: readonly Option[]; selected: string[];
}) {
  const extra = selected.filter((v) => !options.some((o) => o.value === v)).map((v) => ({ value: v, label: v }));
  return (
    <fieldset className="choice-set">
      <legend>{legend}</legend>
      {[...options, ...extra].map((o) => (
        <label key={o.value} className="check">
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
function Text({ name, label, value, hint, ...rest }: {
  name: string; label: string; value: string; hint?: string
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      {label}{rest.required ? " *" : ""}
      <input name={name} defaultValue={value} {...rest} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

/** Product management for non-technical staff: plain labels and standard choices. */
export function CatalogEditor({ rows, storeId, brands, makers, photoBase }: {
  rows: ProductRow[]; storeId: string; brands: Partner[]; makers: Partner[]; photoBase: string;
}) {
  const router = useRouter();
  const [selected, select] = useState("");
  const [kind, setKind] = useState<"brand" | "manufacturer">("brand");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const current = rows.find((r) => r.sku === selected);
  const [category, setCategory] = useState(current?.category ?? "");
  const choose = (sku: string) => {
    select(sku);
    setPhoto(null);
    setMessage("");
    setCategory(rows.find((r) => r.sku === sku)?.category ?? "");
  };
  const photoPath = photo ?? current?.photoPath ?? "";

  async function send(payload: unknown, done = "Saved.") {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/catalog", { method: "POST", body: JSON.stringify(payload) });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error.code);
      setMessage(done);
      router.refresh();
    } catch (e) {
      setMessage(explain(e instanceof Error ? e.message : "unknown"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section aria-labelledby="product-list">
        <h3 id="product-list">Products</h3>
        <div className="product-grid">
          <button type="button" className={"product-tile new" + (selected ? "" : " active")} onClick={() => choose("")}>
            + New product
          </button>
          {rows.map((r) => (
            <button type="button" key={r.sku} className={"product-tile" + (r.sku === selected ? " active" : "")}
              onClick={() => choose(r.sku)} aria-label={r.sku + " · " + r.name}>
              {r.photoPath
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={photoBase + r.photoPath} alt="" loading="lazy" />
                : <span className="no-photo">No photo</span>}
              <strong>{r.sku}</strong>
              <span>{r.name}</span>
              <small>
                {r.archived ? "Archived" : "Active"}
              </small>
            </button>
          ))}
        </div>
      </section>

      <form
        key={selected}
        className="product-form"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const text = (key: string) => String(form.get(key) ?? "").trim() || undefined;
          const stone = text("hasStone");
          const onHand = text("onHand");
          const product = {
            sku: text("sku"), barcode: text("barcode"), name: text("name"), collection: text("collection"),
            brand: text("brand"), manufacturer: text("manufacturer"),
            category: text("category"), jewelryType: text("jewelryType"), goldColor: text("goldColor"),
            shape: text("shape"), profile: text("profile"), direction: text("direction"),
            hasStone: stone === undefined ? undefined : stone === "true",
            stoneColor: text("stoneColor"), finish: text("finish"),
            styleTags: form.getAll("styleTags").map(String), occasionTags: form.getAll("occasionTags").map(String),
            faceShapes: form.getAll("faceShapes").map(String),
            material: text("material"), purity: text("purity"), size: text("size"),
            lengthMm: text("lengthMm"), widthMm: text("widthMm"), weightGrams: text("weightGrams"), gemstones: text("gemstones"),
            price: text("price"), onHand: onHand === undefined ? undefined : Number(onHand),
            displayLocation: text("displayLocation"), productUrl: text("productUrl"), photoPath: text("photoPath"),
            visibleColors: JSON.parse(String(form.get("visibleColors") ?? "[]")),
          };
          void send({ action: current ? "edit" : "create", storeId, product },
            current ? "Changes saved." : "Product added.");
        }}
      >
        <h3>{current ? "Edit product " + current.sku : "Add a new product"}</h3>
        <p className="form-help">
          Enter only what you know for certain and leave the rest empty. The system works out how well the piece suits a
          customer&apos;s skin tone, color season and face from these details.
        </p>

        <fieldset>
          <legend>Identity</legend>
          <div className="form-grid">
            <Text name="sku" label="Product code" value={current?.sku ?? ""} required readOnly={!!current}
              pattern="[A-Za-z0-9][A-Za-z0-9._\-]{0,63}" hint="Example: E01. It cannot be changed after saving." />
            <Text name="name" label="Product name" value={current?.name ?? ""} required maxLength={90} />
            <Text name="collection" label="Collection name" value={current?.collection ?? ""} maxLength={90} />
            <Text name="brand" label="Brand" value={current?.brand ?? ""} required maxLength={90} list="brand-names" />
            <Text name="manufacturer" label="Manufacturer" value={current?.manufacturer ?? ""} maxLength={90} list="maker-names" />
            <Text name="barcode" label="Barcode" value={current?.barcode ?? ""} maxLength={64} />
          </div>
          <datalist id="brand-names">{brands.map((b) => <option key={b.id} value={b.name} />)}</datalist>
          <datalist id="maker-names">{makers.map((m) => <option key={m.id} value={m.name} />)}</datalist>
        </fieldset>

        <fieldset>
          <legend>Features and style</legend>
          <div className="form-grid">
            <Select name="category" label="Category" options={categoryOptions} value={current?.category ?? ""} required
              onChange={setCategory} />
            <Select name="jewelryType" label="Type" value={current?.jewelryType ?? ""}
              options={typeOptions.filter((t) => !category || (t.categories as readonly string[]).includes(category))} />
            <Select name="goldColor" label="Metal color" options={goldColorOptions} value={current?.goldColor ?? ""} required />
            <Select name="shape" label="Shape" options={shapeOptions} value={current?.shape ?? ""} />
            <Select name="profile" label="Profile" options={profileOptions} value={current?.profile ?? ""}
              hint="How thick or bold the piece looks." />
            <Select name="direction" label="Line direction" options={directionOptions} value={current?.direction ?? ""} />
            <Select name="hasStone" label="Stone" value={current?.hasStone ?? ""}
              options={[{ value: "true", label: "Yes" }, { value: "false", label: "None" }]} />
            <Select name="stoneColor" label="Stone color" options={stoneColorOptions} value={current?.stoneColor ?? ""} />
            <Select name="finish" label="Finish" options={finishOptions} value={current?.finish ?? ""} />
          </div>
          <Choices name="styleTags" legend="Style" options={styleOptions} selected={current?.styleTags ?? []} />
          <Choices name="occasionTags" legend="Occasion" options={occasionOptions} selected={current?.occasionTags ?? []} />
          <Choices name="faceShapes" legend="Suits these face shapes (leave empty if not decided)" options={faceShapeOptions}
            selected={current?.faceShapes ?? []} />
        </fieldset>

        <fieldset>
          <legend>Specifications (fill in once checked)</legend>
          <div className="form-grid">
            <Select name="material" label="Material" options={materialOptions} value={current?.material ?? ""} />
            <Text name="purity" label="Gold purity" value={current?.purity ?? ""} maxLength={40} list="purity-values" />
            <Text name="size" label="Size" value={current?.size ?? ""} maxLength={60} hint="Example: 45 cm, size 7" />
            <Text name="lengthMm" label="Length (mm)" value={current?.lengthMm ?? ""} inputMode="decimal" pattern="\d{1,5}(\.\d{1,2})?" />
            <Text name="widthMm" label="Width (mm)" value={current?.widthMm ?? ""} inputMode="decimal" pattern="\d{1,5}(\.\d{1,2})?" />
            <Text name="weightGrams" label="Weight (grams)" value={current?.weightGrams ?? ""} inputMode="decimal" pattern="\d{1,7}(\.\d{1,3})?" />
            <Text name="gemstones" label="Stone type and details" value={current?.gemstones ?? ""} maxLength={250}
              hint="Example: zirconia, 4 mm" />
          </div>
          <datalist id="purity-values">{puritySuggestions.map((p) => <option key={p} value={p} />)}</datalist>
        </fieldset>

        <fieldset>
          <legend>Store, price and photo</legend>
          <div className="form-grid">
            <Text name="price" label="Price (IDR)" value={current?.price ?? ""} inputMode="decimal"
              pattern="(0|[1-9]\d{0,11})(\.\d{1,2})?" hint="Optional. A piece without a price is quoted in store at the day's gold rate." />
            <Text name="onHand" label="Stock on hand" value={current?.onHand ?? ""} type="number" min={0} />
            <Text name="displayLocation" label="Display location" value={current?.displayLocation ?? ""} maxLength={100} />
            <Text name="productUrl" label="Product link" value={current?.productUrl ?? ""} type="url" maxLength={500} />
            <label>
              Upload product photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const data = new FormData();
                  data.set("file", file);
                  setBusy(true);
                  try {
                    const r = await fetch("/api/admin/catalog/photo", { method: "POST", body: data });
                    const result = await r.json();
                    if (!r.ok) throw new Error(result.error.code);
                    setPhoto(result.data.path);
                  } catch (err) {
                    setMessage(explain(err instanceof Error ? err.message : "upload_failed"));
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </label>
            <input type="hidden" name="photoPath" value={photoPath} aria-label="Photo location" readOnly />
            {photoPath && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="product-photo-preview" src={photoBase + photoPath} alt="Current product photo" />
            )}
          </div>
        </fieldset>

        <details>
          <summary>Advanced: verified accent colors</summary>
          <ColorFields initial={current?.visibleColors ?? []} />
        </details>

        <div className="controls">
          <Button type="submit" disabled={busy}>{current ? "Save changes" : "Add product"}</Button>
          {current && !current.archived && (
            <button type="button" className="text-button" disabled={busy}
              onClick={() => send({ action: "archive", sku: selected }, "Product archived.")}>
              Archive product
            </button>
          )}
        </div>
        {current && (
          <p className="form-help">
            {labelOf(categoryOptions, current.category)} · {labelOf(goldColorOptions, current.goldColor)}
            {current.shape && " · " + labelOf(shapeOptions, current.shape)}
          </p>
        )}
      </form>

      <details>
        <summary>Manage brands and manufacturers</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void send({ action: "partner", kind, id: form.get("id") || undefined, name: form.get("name") });
          }}
        >
          <label>
            Type
            <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="brand">Brand</option>
              <option value="manufacturer">Manufacturer</option>
            </select>
          </label>
          <label>
            Entry
            <select key={kind} name="id">
              <option value="">Add new</option>
              {(kind === "brand" ? brands : makers).map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>
            Name
            <input name="name" required maxLength={90} />
          </label>
          <Button type="submit" disabled={busy}>Save</Button>
        </form>
      </details>
      <p role="status">{message}</p>
    </>
  );
}
