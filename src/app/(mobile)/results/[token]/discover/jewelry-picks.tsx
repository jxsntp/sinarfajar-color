"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { inventoryUnavailable, useCurrentInventory } from "@/lib/use-current-inventory";
import { stylingReason } from "@/domains/recommendations/reason-copy";
import { seasonCopy } from "@/domains/sessions/season-copy";
import { goldName, mobileText } from "@/domains/sessions/mobile-copy";
import { jewelryCategory, type JewelryCategory } from "@/domains/recommendations/jewelry-categories";
import { ShowStaff } from "../product/[sku]/inquiry";
import { ProductVisibility } from "./discovery-form";
import { startedPicks, startPicks, type PicksResult } from "./start-picks";

type Item = PicksResult["items"][number];
const order: JewelryCategory[] = ["necklace", "earring", "bracelet", "ring"];
const photoUrlFor = (base: string, path: string) => base + path.split("/").map(encodeURIComponent).join("/");

/**
 * Every piece picked for the customer, two per category, with nothing to choose first. "Open my result" on the sign-up
 * starts the picks; a report opened without them (an older one, or a failed run) shows one button instead.
 */
export function JewelryPicks({ token, locale, photoBase, initial }: {
  token: string; locale: string; photoBase: string; initial: PicksResult | null;
}) {
  const text = mobileText(locale);
  const [baseline, setBaseline] = useState(initial);
  const [pending, setPending] = useState(() => !initial && !!startedPicks(token));
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState<Item | null>(null);
  const result = useCurrentInventory(token, baseline);

  // Waits for the request the sign-up or the button started; it never starts one itself.
  useEffect(() => {
    if (!pending) return;
    let shown = true;
    startedPicks(token)?.then(
      (picks) => { if (shown) setBaseline(picks); },
      (error: unknown) => {
        const code = error instanceof Error ? error.message : "";
        if (shown) setMessage(code === "alternatives_limit" ? text.limit : code === "processing" ? text.retry : text.pickError);
      },
    ).finally(() => { if (shown) setPending(false); });
    return () => { shown = false; };
  }, [pending, token, text]);

  const groups = order.flatMap((category) => {
    const items = result?.items.filter((item) => jewelryCategory(item.category) === category) ?? [];
    return items.length ? [{ category, items }] : [];
  });
  return (
    <section id="perhiasan" className="jewel-all">
      <h2>{text.allTitle}</h2>
      {result?.golds && typeof result.warmColoring === "boolean" && (
        <p className="jewel-gold">{text.goldLine.replace("{best}", goldName(result.golds[0], locale))
          .replace("{second}", goldName(result.golds[1], locale).toLowerCase()).replace("{tone}", text.tones[result.warmColoring ? "warm" : "cool"])}</p>
      )}
      <div role="status">
        {pending ? <p>{text.loading}</p> : message ? <p>{message}</p> : baseline && !result ? <p>{inventoryUnavailable(locale)}</p> : null}
      </div>
      {!baseline && !pending && (
        <button type="button" className="action" data-track="jewelry-show" onClick={() => {
          void startPicks(token).catch(() => {});
          setMessage("");
          setPending(true);
        }}>{message ? text.tryAgain : text.showAll}</button>
      )}
      {result && !groups.length && <p className="jewel-empty">{text.empty}</p>}
      {result && groups.map(({ category, items }) => (
        <section key={category} aria-label={text.jewelryCategories[category]}>
          <h3>{text.jewelryCategories[category]}</h3>
          <ul className="jewel-picks">
            {items.map((item) => (
              <li key={result.runId + item.sku}>
                <button type="button" className="jewel-pick" data-track="jewelry-piece-open" onClick={() => setOpen(item)}>
                  <ProductVisibility token={token} runId={result.runId} item={item} />
                  {item.photoPath ? <Image unoptimized src={photoUrlFor(photoBase, item.photoPath)} alt="" width={400} height={400} />
                    : <span className="jewel-blank" aria-hidden />}
                  <span className="jewel-pick-text">
                    <strong>{item.name}</strong>
                    <span>{goldName(item.goldColor, locale)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {open && result && <Medal item={open} faceShape={result.faceShape} golds={result.golds} warm={result.warmColoring} token={token} runId={result.runId} locale={locale} photoBase={photoBase} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** Why the piece suits the customer, in the AI's words or the standard ones. */
function Why({ item, faceShape, golds, warm, locale }: {
  item: Item; faceShape: PicksResult["faceShape"]; golds: PicksResult["golds"]; warm: PicksResult["warmColoring"]; locale: string;
}) {
  const text = mobileText(locale);
  // A fixed line about this piece's gold, written by the app and never by the AI (2026-12-21).
  const place = golds?.indexOf(item.goldColor as never) ?? -1;
  const gold = place >= 0 && typeof warm === "boolean"
    ? text.goldFit[place === 0 ? "best" : "second"].replace("{gold}", goldName(item.goldColor, locale)).replace("{tone}", text.tones[warm ? "warm" : "cool"]) : "";
  // About the design only: the gold advice is shown once, above all the pieces (2026-12-20).
  // A ring or bracelet is chosen to go with the look, not to do something for the face.
  const onHand = ["ring", "bracelet"].includes(jewelryCategory(item.category) ?? "");
  const title = !item.faceReason ? text.whyPick : onHand ? text.whyYou : text.whyFace;
  return (
    <section className="medal-why" aria-label={title}>
      <h4>{title}</h4>
      {item.faceReason && faceShape && !onHand && (
        <p className="medal-shape">{text.faceShapeLabel} <strong>{seasonCopy(locale).faceShapes[faceShape]}</strong></p>
      )}
      <p>{item.explanation ?? stylingReason(item.faceReason ?? item.reason, locale)}</p>
      {item.explanation && <small>{text.byAi}</small>}
      {gold && <p className="medal-gold">{gold}</p>}
    </section>
  );
}

/** The chosen piece, popped up as a medal: its full details, why it was picked, and the card to show staff. */
function Medal({ item, faceShape, golds, warm, token, runId, locale, photoBase, onClose }: {
  item: Item; faceShape: PicksResult["faceShape"]; golds: PicksResult["golds"]; warm: PicksResult["warmColoring"]; token: string; runId: string; locale: string; photoBase: string; onClose: () => void;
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
              : <span className="jewel-blank" aria-hidden />}
          </div>
        </div>
        <p className="medal-kicker">{text.yourPick}</p>
        <h3>{item.name}</h3>
        <p className="medal-meta">{item.brand}</p>
        <Why item={item} faceShape={faceShape} golds={golds} warm={warm} locale={locale} />
        <dl>
          <dt>{text.sku}</dt>
          <dd>{item.sku}</dd>
          {item.goldColor && <><dt>{text.goldLabel}</dt><dd>{goldName(item.goldColor, locale)}</dd></>}
          {item.purity && <><dt>{text.purityLabel}</dt><dd>{item.purity}</dd></>}
          {item.weightGrams && <><dt>{text.weight}</dt><dd>{item.weightGrams} g</dd></>}
          {item.gemstones && <><dt>{text.gems}</dt><dd>{item.gemstones}</dd></>}
        </dl>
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
