"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { inventoryUnavailable, useCurrentInventory } from "@/lib/use-current-inventory";
import { Button } from "@/components/ui/button";
import { recoverEvents, visibleEvent } from "@/lib/client-events";
import { stylingReason } from "@/domains/recommendations/reason-copy";
import { goldName, mobileText } from "@/domains/sessions/mobile-copy";
import { jewelryCategory, type JewelryCategory } from "@/domains/recommendations/jewelry-categories";
import type { readResult } from "@/domains/recommendations/discovery";
import type { PaletteSnapshot } from "@/domains/color-analysis/result";
import { ShowStaff } from "../product/[sku]/inquiry";

type Result = Awaited<ReturnType<typeof readResult>>;

type Item = Result["items"][number];
/** The order customers swipe through on the report. */
const swipeOrder: JewelryCategory[] = ["necklace", "bracelet", "earring", "ring"];

/** Category chips over a sideways carousel of photos; tapping a piece pops it up as a medal with its details. */
function CategoryCarousel({ items, locale, token, runId, photoBase }: {
  items: Item[]; locale: string; token: string; runId: string; photoBase: string;
}) {
  const text = mobileText(locale);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<Item | null>(null);
  const groups = swipeOrder.map((category) => ({ category, items: items.filter((item) => jewelryCategory(item.category) === category) }));
  const { category, items: picks } = groups[active];
  return (
    <div className="jewel-swiper">
      <div className="jewel-tabs" role="tablist" aria-label={text.jewelryTitle}>
        {groups.map(({ category: name, items: group }, index) => (
          <button key={name} type="button" role="tab" aria-selected={index === active} data-track={"jewelry-tab-" + name}
            className={index === active ? "active" : undefined} onClick={() => setActive(index)}>
            {text.jewelryCategories[name]}<span>{group.length}</span>
          </button>
        ))}
      </div>
      <section role="tabpanel" aria-label={text.jewelryCategories[category]}>
        {picks.length ? (
          <ul className="jewel-carousel" key={category}>
            {picks.map((item) => (
              <li key={runId + item.sku}>
                <button type="button" className="jewel-tile" data-track="jewelry-piece-open" onClick={() => setOpen(item)}>
                  <ProductVisibility token={token} runId={runId} item={item} />
                  {item.photoPath ? <Image unoptimized src={photoUrlFor(photoBase, item.photoPath)} alt="" width={300} height={300} loading="eager" />
                    : <span className="jewel-tile-blank" aria-hidden />}
                  <span className="jewel-tile-name">{item.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="jewel-empty">{text.categoryEmpty}</p>}
      </section>
      {open && <Medal item={open} token={token} runId={runId} locale={locale} photoBase={photoBase} onClose={() => setOpen(null)} />}
    </div>
  );
}

const photoUrlFor = (base: string, path: string) => base + path.split("/").map(encodeURIComponent).join("/");

/** The chosen piece, popped up as a medal: its full details, why it was picked, and the card to show staff. */
function Medal({ item, token, runId, locale, photoBase, onClose }: {
  item: Item; token: string; runId: string; locale: string; photoBase: string; onClose: () => void;
}) {
  const text = mobileText(locale);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="medal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="medal-sheet" role="dialog" aria-modal="true" aria-label={item.name}>
        {/* Opening the medal is the product detail view. */}
        <ProductVisibility token={token} runId={runId} item={item} detail />
        <div className="medal">
          <span className="medal-ribbon" aria-hidden />
          <div className="medal-face">
            {item.photoPath ? <Image unoptimized src={photoUrlFor(photoBase, item.photoPath)} alt={item.name} width={320} height={320} loading="eager" />
              : <span className="jewel-tile-blank" aria-hidden />}
          </div>
        </div>
        <p className="medal-kicker">{text.yourPick}</p>
        <h3>{item.name}</h3>
        <p className="medal-meta">{item.brand}</p>
        <dl>
          <dt>{text.sku}</dt>
          <dd>{item.sku}</dd>
          {item.goldColor && <><dt>{text.goldLabel}</dt><dd>{goldName(item.goldColor, locale)}</dd></>}
          {item.purity && <><dt>{text.purityLabel}</dt><dd>{item.purity}</dd></>}
          {item.weightGrams && <><dt>{text.weight}</dt><dd>{item.weightGrams} g</dd></>}
          {item.gemstones && <><dt>{text.gems}</dt><dd>{item.gemstones}</dd></>}
        </dl>
        <p className="medal-reason">{item.explanation ?? stylingReason(item.reason, locale)}</p>
        <div className="controls">
          <ShowStaff token={token} sku={item.sku} runId={runId} locale={locale} name={item.name}
            detail={[goldName(item.goldColor, locale), item.purity].filter(Boolean).join(" · ")}
            photo={item.photoPath ? photoUrlFor(photoBase, item.photoPath) : null} />
          <button type="button" className="choice" onClick={onClose}>{text.close}</button>
        </div>
      </div>
    </div>
  );
}

export function ProductVisibility({
  token,
  runId,
  item,
  detail = false,
}: {
  token: string;
  runId: string;
  item?: { sku: string; rank: number };
  detail?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const sku = item?.sku;
  const rank = item?.rank;
  useEffect(() => {
    const marker = ref.current;
    if (!marker) return;
    let seen = false,
      inView = false;
    const notify = () => {
      if (
        !seen &&
        inView &&
        document.visibilityState === "visible" &&
        !(document as Document & { prerendering?: boolean }).prerendering
      ) {
        seen = true;
        if (sku && rank)
          void visibleEvent(token, detail ? "product_detail_viewed" : "recommendation_impression", { runId, sku, rank });
      }
    };
    const observer = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      notify();
    });
    observer.observe(marker);
    document.addEventListener("visibilitychange", notify);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", notify);
    };
  }, [token, runId, sku, rank, detail]);
  return <span ref={ref} aria-hidden className="block h-px" />;
}
function Card({
  item,
  token,
  runId,
  locale,
  photoBase,
}: {
  item: Item;
  token: string;
  runId: string;
  locale: string;
  photoBase: string;
}) {
  const text = mobileText(locale);
  return (
    <article className="jewel">
      <ProductVisibility token={token} runId={runId} item={item} />
      {item.photoPath && (
        <Image
          unoptimized
          src={
            photoBase +
            item.photoPath.split("/").map(encodeURIComponent).join("/")
          }
          alt={item.name}
          width={420}
          height={300}
        />
      )}
      <h2>
        <Link
          prefetch={false}
          href={
            "/results/" +
            token +
            "/product/" +
            encodeURIComponent(item.sku) +
            "?run=" +
            runId
          }
          onClick={(event) => {
            if (event.isTrusted)
              void visibleEvent(token, "recommended_product_clicked", {
                sku: item.sku,
                rank: item.rank,
                runId,
              });
          }}
        >
          {item.name}
        </Link>
      </h2>
      <p>
        {[item.brand, goldName(item.goldColor, locale), item.purity].filter(Boolean).join(" · ")}
      </p>
      <dl>
        <dt>{text.sku}</dt>
        <dd>{item.sku}</dd>
        {item.weightGrams && (
          <>
            <dt>{text.weight}</dt>
            <dd>{item.weightGrams} g</dd>
          </>
        )}
        {item.gemstones && (
          <>
            <dt>{text.gems}</dt>
            <dd>{item.gemstones}</dd>
          </>
        )}
      </dl>
      <p>{item.explanation ?? stylingReason(item.reason, locale)}</p>
    </article>
  );
}
export function DiscoveryForm({
  token,
  initial,
  locale,
  photoBase,
  shades,
  swatchVersion,
  trial,
  embedded = false,
}: {
  token: string;
  initial: Result | null;
  locale: string;
  photoBase: string;
  shades: PaletteSnapshot;
  swatchVersion: string | null;
  trial: boolean;
  /** Inside the report's jewelry section, whose title is the section's own. */
  embedded?: boolean;
}) {
  const text = mobileText(locale);
  const [baseline, setResult] = useState(initial);
  const result = useCurrentInventory(token, baseline);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const attempt = useRef<{ preferences: string; key: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  // Season reports: the customer's own tap that opens the jewelry section runs the picks, so no button is needed.
  // Only a tap counts; a page load, a link to #perhiasan or a crawler never starts a run.
  const [auto, setAuto] = useState(false);
  const previous = initial?.status === "complete" ? initial.preferences : {};
  const english = locale === "en-US";
  useEffect(() => {
    if (!embedded || !trial || initial?.status === "complete") return;
    const summary = form.current?.closest("details")?.querySelector(":scope > summary");
    if (!summary) return;
    const run = () => {
      summary.removeEventListener("click", run);
      setAuto(true);
      form.current?.requestSubmit();
    };
    summary.addEventListener("click", run);
    return () => summary.removeEventListener("click", run);
  }, [embedded, trial, initial]);
  useEffect(() => {
    const recover = () => {
      void recoverEvents(token);
    };
    recover();
    window.addEventListener("online", recover);
    return () => window.removeEventListener("online", recover);
  }, [token]);
  return (
    <>
      {embedded ? <p className="jewel-intro">{trial ? text.jewelryIntro : text.hint}</p> : trial ? <header className="jewel-head">
        <p className="eyebrow">{text.jewelryKicker}</p>
        <h2>{text.jewelryTitle}</h2>
        <p>{text.jewelryIntro}</p>
      </header> : <>
        <h1>{text.title}</h1>
        <p>{text.hint}</p>
      </>}
      <form
        ref={form}
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const data = new FormData(event.currentTarget);
          const selected = data.getAll("selectedSwatchIds").map(String);
          if (selected.length > 6) {
            setMessage(english ? "Choose up to six colors." : "Pilih hingga enam warna.");
            return;
          }
          const preferences = trial ? {} : {
            ...Object.fromEntries([...data].filter(([name, value]) =>
              value !== "" && name !== "selectedSwatchIds" && name !== "useColorProfile")),
            useColorProfile: data.get("useColorProfile") !== "false",
            ...(selected.length ? { selectedSwatchIds: selected.sort(), selectedSwatchVersion: swatchVersion } : {}),
          };
          const canonical = JSON.stringify(preferences);
          if (attempt.current?.preferences !== canonical)
            attempt.current = {
              preferences: canonical,
              key: crypto.randomUUID(),
            };
          setPending(true);
          setMessage("");
          try {
            const response = await fetch("/api/mobile/recommendations", {
              method: "POST",
              headers: {
                Authorization: "Bearer " + token,
                "Idempotency-Key": attempt.current.key,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ preferences }),
            });
            const json = await response.json();
            if (!response.ok) throw new Error(json.error.code);
            if (json.data.status === "processing") setMessage(text.retry);
            else {
              setResult(json.data);
              attempt.current = null;
            }
          } catch (error) {
            setMessage(
              error instanceof Error && error.message === "alternatives_limit"
                ? text.limit
                : text.error,
            );
          } finally {
            setPending(false);
          }
        }}
      >
        {!trial && <>
        <div className="form-grid">
          {Object.entries({
            category: text.category,
            requiredBrand: text.brand,
            requiredGold: text.gold,
            requiredPurity: text.purity,
            style: text.style,
            occasion: text.occasion,
            preferredGold: text.preferred,
          }).map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                name={name}
                defaultValue={String(previous[name as keyof typeof previous] ?? "")}
                maxLength={name === "requiredBrand" ? 90 : 40}
                inputMode={name.endsWith("Budget") ? "decimal" : "text"}
              />
            </label>
          ))}
          <label>
            {text.profile}
            <select name="useColorProfile" defaultValue={String(previous.useColorProfile ?? previous.colorPreference !== "skip")}>
              <option value="true">{text.fromReport}</option>
              <option value="false">{text.skipColor}</option>
            </select>
          </label>
        </div>
        {!!shades.length && <details className="palette-overrides">
          <summary>{english ? "Choose accent colors" : "Pilih warna aksen"}</summary>
          <p>{english ? "Choose up to six preferred shades." : "Pilih hingga enam warna favorit."}</p>
          <div className="form-grid">{shades.map((swatch) => <label key={swatch.id} className="inline-option">
            <input type="checkbox" name="selectedSwatchIds" value={swatch.id}
              defaultChecked={previous.selectedSwatchVersion === swatchVersion && previous.selectedSwatchIds?.includes(swatch.id)} />
            <span className="accent-sample" aria-hidden style={{ backgroundColor: swatch.display }} />
            {swatch.label[english ? "en" : "id"]}
          </label>)}</div>
        </details>}
        </>}
        {/* Hidden while the automatic run loads; it returns as "refresh", or as a retry if the run failed. */}
        <Button type="submit" data-track="discover-submit" disabled={pending}
          hidden={auto && pending && result?.status !== "complete"}>
          {pending
            ? text.loading
            : result?.status === "complete"
              ? (trial ? text.refresh : text.edit)
              : text.submit}
        </Button>
      </form>
      <p role="status">{message || (auto && pending ? text.loading : "") || (baseline && !result ? inventoryUnavailable(locale) : "")}</p>
      {result?.status === "complete" && (
        <section>
          {!trial && <h2>{text.selection}</h2>}
          {result.fallback && <p>{text.fallback}</p>}
          {trial ? <CategoryCarousel items={result.items} locale={locale} token={token} runId={result.runId} photoBase={photoBase} />
            : result.items.length ? result.items.map((item) => (
            <Card item={item} key={result.runId + item.sku} runId={result.runId} token={token} locale={locale} photoBase={photoBase} />
          )) : <p>{text.empty}</p>}
        </section>
      )}
    </>
  );
}
