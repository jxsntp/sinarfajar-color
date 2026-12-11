"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ColorFields } from "./color-fields";
import type { VisibleColor } from "@/domains/catalog/visible-colors";
import {
  categoryOptions, directionOptions, finishOptions, goldColorOptions, labelOf, materialOptions, occasionOptions,
  profileOptions, puritySuggestions, shapeOptions, stoneColorOptions, styleOptions, typeOptions,
} from "@/domains/catalog/attributes";

/** One product as the form shows it. Empty strings mean "not filled in". */
export type ProductRow = {
  sku: string; barcode: string; name: string; collection: string; archived: boolean;
  brand: string; manufacturer: string;
  category: string; jewelryType: string; goldColor: string; shape: string; profile: string; direction: string;
  hasStone: "" | "true" | "false"; stoneColor: string; finish: string;
  styleTags: string[]; occasionTags: string[];
  material: string; purity: string; size: string; lengthMm: string; widthMm: string; weightGrams: string; gemstones: string;
  price: string; onHand: string; displayLocation: string; productUrl: string; photoPath: string;
  visibleColors: VisibleColor[];
};
type Partner = { id: string; name: string };
type Option = { value: string; label: string };

const errors: Record<string, string> = {
  duplicate_sku: "Kode produk ini sudah dipakai.",
  price_required_for_stock: "Isi harga sebelum mengisi stok atau lokasi pajang.",
  invalid_request: "Ada isian yang belum sesuai. Periksa kembali.",
  invalid_photo_size: "Foto terlalu besar (maksimal 4 MB).",
  unsupported_photo: "Gunakan foto JPG, PNG atau WebP.",
  storage_unconfigured: "Penyimpanan foto belum diatur.",
};
const explain = (code: string) => errors[code] ?? "Gagal menyimpan (" + code + ").";

function Select({ name, label, options, value, required, hint, onChange }: {
  name: string; label: string; options: readonly Option[]; value: string; required?: boolean; hint?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <label>
      {label}{required ? " *" : ""}
      <select name={name} defaultValue={value} required={required} onChange={(e) => onChange?.(e.target.value)}>
        <option value="">{required ? "Pilih…" : "Belum diisi"}</option>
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

/** Product management for non-technical staff: Indonesian labels and standard choices. */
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

  async function send(payload: unknown, done = "Tersimpan.") {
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
        <h3 id="product-list">Daftar produk</h3>
        <div className="product-grid">
          <button type="button" className={"product-tile new" + (selected ? "" : " active")} onClick={() => choose("")}>
            + Produk baru
          </button>
          {rows.map((r) => (
            <button type="button" key={r.sku} className={"product-tile" + (r.sku === selected ? " active" : "")}
              onClick={() => choose(r.sku)} aria-label={r.sku + " · " + r.name}>
              {r.photoPath
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={photoBase + r.photoPath} alt="" loading="lazy" />
                : <span className="no-photo">Belum ada foto</span>}
              <strong>{r.sku}</strong>
              <span>{r.name}</span>
              <small>
                {r.archived ? "Diarsipkan" : !r.price ? "Belum ada harga" : Number(r.onHand) > 0 ? "Stok " + r.onHand : "Stok habis"}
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
            material: text("material"), purity: text("purity"), size: text("size"),
            lengthMm: text("lengthMm"), widthMm: text("widthMm"), weightGrams: text("weightGrams"), gemstones: text("gemstones"),
            price: text("price"), onHand: onHand === undefined ? undefined : Number(onHand),
            displayLocation: text("displayLocation"), productUrl: text("productUrl"), photoPath: text("photoPath"),
            visibleColors: JSON.parse(String(form.get("visibleColors") ?? "[]")),
          };
          void send({ action: current ? "edit" : "create", storeId, product },
            current ? "Perubahan tersimpan." : "Produk ditambahkan.");
        }}
      >
        <h3>{current ? "Ubah produk " + current.sku : "Tambah produk baru"}</h3>
        <p className="form-help">
          Isi hanya data yang sudah pasti; kosongkan yang belum diketahui. Kecocokan dengan warna kulit, musim warna
          dan wajah pelanggan dihitung otomatis oleh sistem dari ciri produk ini.
        </p>

        <fieldset>
          <legend>Identitas</legend>
          <div className="form-grid">
            <Text name="sku" label="Kode produk" value={current?.sku ?? ""} required readOnly={!!current}
              pattern="[A-Za-z0-9][A-Za-z0-9._\-]{0,63}" hint="Contoh: E01. Tidak bisa diubah setelah disimpan." />
            <Text name="name" label="Nama produk" value={current?.name ?? ""} required maxLength={90} />
            <Text name="collection" label="Nama koleksi" value={current?.collection ?? ""} maxLength={90} />
            <Text name="brand" label="Merek" value={current?.brand ?? ""} required maxLength={90} list="brand-names" />
            <Text name="manufacturer" label="Produsen" value={current?.manufacturer ?? ""} maxLength={90} list="maker-names" />
            <Text name="barcode" label="Barcode" value={current?.barcode ?? ""} maxLength={64} />
          </div>
          <datalist id="brand-names">{brands.map((b) => <option key={b.id} value={b.name} />)}</datalist>
          <datalist id="maker-names">{makers.map((m) => <option key={m.id} value={m.name} />)}</datalist>
        </fieldset>

        <fieldset>
          <legend>Ciri dan gaya</legend>
          <div className="form-grid">
            <Select name="category" label="Kategori" options={categoryOptions} value={current?.category ?? ""} required
              onChange={setCategory} />
            <Select name="jewelryType" label="Jenis" value={current?.jewelryType ?? ""}
              options={typeOptions.filter((t) => !category || (t.categories as readonly string[]).includes(category))} />
            <Select name="goldColor" label="Warna logam" options={goldColorOptions} value={current?.goldColor ?? ""} required />
            <Select name="shape" label="Bentuk" options={shapeOptions} value={current?.shape ?? ""} />
            <Select name="profile" label="Tampilan" options={profileOptions} value={current?.profile ?? ""}
              hint="Seberapa tebal atau mencolok perhiasan terlihat." />
            <Select name="direction" label="Arah bentuk" options={directionOptions} value={current?.direction ?? ""} />
            <Select name="hasStone" label="Batu" value={current?.hasStone ?? ""}
              options={[{ value: "true", label: "Ada" }, { value: "false", label: "Tidak ada" }]} />
            <Select name="stoneColor" label="Warna batu" options={stoneColorOptions} value={current?.stoneColor ?? ""} />
            <Select name="finish" label="Permukaan" options={finishOptions} value={current?.finish ?? ""} />
          </div>
          <Choices name="styleTags" legend="Kesan" options={styleOptions} selected={current?.styleTags ?? []} />
          <Choices name="occasionTags" legend="Acara" options={occasionOptions} selected={current?.occasionTags ?? []} />
        </fieldset>

        <fieldset>
          <legend>Spesifikasi (isi jika sudah diperiksa)</legend>
          <div className="form-grid">
            <Select name="material" label="Bahan" options={materialOptions} value={current?.material ?? ""} />
            <Text name="purity" label="Kadar emas" value={current?.purity ?? ""} maxLength={40} list="purity-values" />
            <Text name="size" label="Ukuran" value={current?.size ?? ""} maxLength={60} hint="Contoh: 45 cm, ukuran 7" />
            <Text name="lengthMm" label="Panjang (mm)" value={current?.lengthMm ?? ""} inputMode="decimal" pattern="\d{1,5}(\.\d{1,2})?" />
            <Text name="widthMm" label="Lebar (mm)" value={current?.widthMm ?? ""} inputMode="decimal" pattern="\d{1,5}(\.\d{1,2})?" />
            <Text name="weightGrams" label="Berat (gram)" value={current?.weightGrams ?? ""} inputMode="decimal" pattern="\d{1,7}(\.\d{1,3})?" />
            <Text name="gemstones" label="Jenis dan keterangan batu" value={current?.gemstones ?? ""} maxLength={250}
              hint="Contoh: zirkonia, 4 mm" />
          </div>
          <datalist id="purity-values">{puritySuggestions.map((p) => <option key={p} value={p} />)}</datalist>
        </fieldset>

        <fieldset>
          <legend>Toko, harga dan foto</legend>
          <div className="form-grid">
            <Text name="price" label="Harga (Rp)" value={current?.price ?? ""} inputMode="decimal"
              pattern="(0|[1-9]\d{0,11})(\.\d{1,2})?" hint="Tanpa harga, produk tampil di daftar tetapi belum direkomendasikan." />
            <Text name="onHand" label="Stok tersedia" value={current?.onHand ?? ""} type="number" min={0} />
            <Text name="displayLocation" label="Lokasi pajang" value={current?.displayLocation ?? ""} maxLength={100} />
            <Text name="productUrl" label="Link produk" value={current?.productUrl ?? ""} type="url" maxLength={500} />
            <label>
              Unggah foto produk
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
            <input type="hidden" name="photoPath" value={photoPath} aria-label="Lokasi foto" readOnly />
            {photoPath && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="product-photo-preview" src={photoBase + photoPath} alt="Foto produk saat ini" />
            )}
          </div>
        </fieldset>

        <details>
          <summary>Lanjutan: warna aksen terverifikasi</summary>
          <ColorFields initial={current?.visibleColors ?? []} />
        </details>

        <div className="controls">
          <Button type="submit" disabled={busy}>{current ? "Simpan perubahan" : "Tambah produk"}</Button>
          {current && !current.archived && (
            <button type="button" className="text-button" disabled={busy}
              onClick={() => send({ action: "archive", sku: selected }, "Produk diarsipkan.")}>
              Arsipkan produk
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
        <summary>Kelola merek dan produsen</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void send({ action: "partner", kind, id: form.get("id") || undefined, name: form.get("name") });
          }}
        >
          <label>
            Jenis
            <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="brand">Merek</option>
              <option value="manufacturer">Produsen</option>
            </select>
          </label>
          <label>
            Data
            <select key={kind} name="id">
              <option value="">Tambah baru</option>
              {(kind === "brand" ? brands : makers).map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>
            Nama
            <input name="name" required maxLength={90} />
          </label>
          <Button type="submit" disabled={busy}>Simpan</Button>
        </form>
      </details>
      <p role="status">{message}</p>
    </>
  );
}
