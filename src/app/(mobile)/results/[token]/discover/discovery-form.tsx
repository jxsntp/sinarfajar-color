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

type Result = Awaited<ReturnType<typeof readResult>>;

type Item = Result["items"][number];
/** The order customers swipe through on the report. */
const swipeOrder: JewelryCategory[] = ["necklace", "bracelet", "earring", "ring"];

/** One panel per category, swiped sideways; the chips above follow the swipe and jump to a category. */
function CategorySwiper({ items, render, locale }: {
  items: Item[]; render: (item: Item) => React.ReactNode; locale: string;
}) {
  const text = mobileText(locale);
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const groups = swipeOrder.map((category) => ({ category, items: items.filter((item) => jewelryCategory(item.category) === category) }));
  const go = (index: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
    setActive(index);
  };
  return (
    <div className="jewel-swiper">
      <div className="jewel-tabs" role="tablist" aria-label={text.jewelryTitle}>
        {groups.map(({ category, items: picks }, index) => (
          <button key={category} type="button" role="tab" aria-selected={index === active} data-track={"jewelry-tab-" + category}
            className={index === active ? "active" : undefined} onClick={() => go(index)}>
            {text.jewelryCategories[category]}<span>{picks.length}</span>
          </button>
        ))}
      </div>
      <div className="jewel-track" ref={track} onScroll={(event) => {
        const el = event.currentTarget;
        const index = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
        if (index !== active) setActive(index);
      }}>
        {groups.map(({ category, items: picks }, index) => (
          <section key={category} className="jewel-panel" role="tabpanel" aria-label={text.jewelryCategories[category]} aria-hidden={index !== active}>
            {picks.length ? picks.map(render) : <p className="jewel-empty">{text.categoryEmpty}</p>}
          </section>
        ))}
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
  const previous = initial?.status === "complete" ? initial.preferences : {};
  const english = locale === "en-US";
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
        <Button type="submit" data-track="discover-submit" disabled={pending}>
          {pending
            ? text.loading
            : result?.status === "complete"
              ? (trial ? text.refresh : text.edit)
              : text.submit}
        </Button>
      </form>
      <p role="status">{message || (baseline && !result ? inventoryUnavailable(locale) : "")}</p>
      {result?.status === "complete" && (
        <section>
          {!trial && <h2>{text.selection}</h2>}
          {result.fallback && <p>{text.fallback}</p>}
          {trial ? <CategorySwiper items={result.items} locale={locale} render={(item) => (
            <Card item={item} key={result.runId + item.sku} runId={result.runId} token={token} locale={locale} photoBase={photoBase} />
          )} /> : result.items.length ? result.items.map((item) => (
            <Card item={item} key={result.runId + item.sku} runId={result.runId} token={token} locale={locale} photoBase={photoBase} />
          )) : <p>{text.empty}</p>}
        </section>
      )}
    </>
  );
}
