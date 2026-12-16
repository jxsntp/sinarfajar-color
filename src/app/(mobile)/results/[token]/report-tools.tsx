"use client";
import { useState } from "react";
import { visibleEvent } from "@/lib/client-events";
import { experience, type Tone } from "@/domains/sessions/palette";
import { mobileText } from "@/domains/sessions/mobile-copy";

export async function mobileAction(token: string, data: object) {
  const response = await fetch("/api/mobile/actions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error.code);
  return json.data;
}

const card = { width: 1080, height: 1350, ink: "#2A1D1F", accent: "#861E2C", gold: "#C9A35B", paper: "#F7F2E9" };
const serif = '"Cormorant Garamond", Garamond, Georgia, "Times New Roman", serif';
const sans = 'Jost, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** Splits text into at most `max` lines that fit `width`. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? line + " " + word : word;
    if (context.measureText(next).width > width && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, max);
}

/** The Instagram glyph: a rounded square, a lens and a dot. */
function instagramGlyph(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  context.save();
  context.strokeStyle = card.accent;
  context.fillStyle = card.accent;
  context.lineWidth = size * 0.09;
  context.beginPath();
  context.roundRect(x, y, size, size, size * 0.28);
  context.stroke();
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size * 0.22, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.arc(x + size * 0.76, y + size * 0.24, size * 0.055, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/** A portrait (4:5) keepsake card: logo, season, palette swatches and the store's Instagram. */
async function makeCard({ colors, label, names, line, logo, instagram, kicker, gold, traits }: {
  colors: string[]; label: string; names?: string[]; line?: string; logo?: string; instagram?: string; kicker?: string;
  gold?: { label: string; name: string };
  /** The face conclusion, e.g. "Hangat · Terang · Jernih · Wajah oval". */
  traits?: string[];
}): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = card.width;
  canvas.height = card.height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  await document.fonts?.ready;
  const center = card.width / 2;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";

  // Paper, with a soft glow of the palette's first color behind the title.
  context.fillStyle = card.paper;
  context.fillRect(0, 0, card.width, card.height);
  const glow = context.createRadialGradient(center, 420, 40, center, 420, 620);
  glow.addColorStop(0, (colors[0] ?? card.gold) + "40");
  glow.addColorStop(1, card.paper + "00");
  context.fillStyle = glow;
  context.fillRect(0, 0, card.width, card.height);
  // A fine double frame.
  context.strokeStyle = card.gold;
  context.lineWidth = 2;
  context.strokeRect(44, 44, card.width - 88, card.height - 88);
  context.lineWidth = 1;
  context.strokeRect(56, 56, card.width - 112, card.height - 112);

  let y = 120;
  const mark = logo ? await loadImage(logo) : null;
  if (mark) {
    const height = 150, width = (mark.width / mark.height) * height;
    context.drawImage(mark, center - width / 2, y, width, height);
    y += height + 70;
  } else {
    y += 60;
  }
  context.fillStyle = card.accent;
  context.font = `500 26px ${sans}`;
  context.letterSpacing = "8px";
  if (kicker) context.fillText(kicker.toUpperCase(), center + 4, y);
  context.letterSpacing = "0px";
  y += 100;
  context.font = `600 104px ${serif}`;
  for (const text of wrap(context, label, 900, 2)) { context.fillText(text, center, y); y += 104; }
  if (line) {
    context.fillStyle = card.ink;
    context.font = `italic 400 34px ${serif}`;
    y += 6;
    for (const text of wrap(context, line, 820, 3)) { context.fillText(text, center, y); y += 46; }
  }

  if (traits?.length) {
    y += 30;
    context.fillStyle = card.accent;
    context.font = `500 28px ${sans}`;
    context.letterSpacing = "4px";
    for (const text of wrap(context, traits.join("  ·  ").toUpperCase(), 860, 2)) { context.fillText(text, center + 2, y); y += 40; }
    context.letterSpacing = "0px";
    y -= 10;
  }

  // The best gold: the one result a customer can act on at the counter.
  if (gold) {
    y += 34;
    context.font = `500 26px ${sans}`;
    const text = gold.label.toUpperCase() + "  ·  " + gold.name;
    context.letterSpacing = "3px";
    const width = context.measureText(text).width + 64;
    context.letterSpacing = "0px";
    const shine = context.createLinearGradient(center - width / 2, 0, center + width / 2, 0);
    shine.addColorStop(0, "#E9D08F"); shine.addColorStop(0.5, "#F8EBC6"); shine.addColorStop(1, "#D8B66A");
    context.fillStyle = shine;
    context.beginPath();
    context.roundRect(center - width / 2, y - 38, width, 56, 28);
    context.fill();
    context.fillStyle = card.ink;
    context.letterSpacing = "3px";
    context.fillText(text, center + 1.5, y);
    context.letterSpacing = "0px";
    y += 20;
  }

  // Swatches: round chips in rows of five, each named underneath.
  const perRow = Math.min(5, colors.length), size = 132, gap = 36;
  const rows = Math.ceil(colors.length / perRow);
  const top = Math.max(y + 60, card.height - 260 - rows * (size + 88));
  colors.forEach((color, i) => {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, colors.length - row * perRow);
    const start = center - (inRow * size + (inRow - 1) * gap) / 2;
    const cx = start + (i % perRow) * (size + gap) + size / 2, cy = top + row * (size + 88) + size / 2;
    context.save();
    context.shadowColor = "#2A1D1F33";
    context.shadowBlur = 18;
    context.shadowOffsetY = 6;
    context.fillStyle = color;
    context.beginPath();
    context.arc(cx, cy, size / 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.strokeStyle = "#ffffffcc";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, size / 2 - 1.5, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = card.ink;
    context.font = `400 22px ${sans}`;
    context.fillText(names?.[i] ?? color.toUpperCase(), cx, cy + size / 2 + 38, size + gap - 6);
  });

  // Footer: a short gold rule, the Instagram handle and the brand.
  const footer = card.height - 120;
  context.strokeStyle = card.gold;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(center - 60, footer - 40);
  context.lineTo(center + 60, footer - 40);
  context.stroke();
  if (instagram) {
    context.font = `500 34px ${sans}`;
    const handle = "@" + instagram, glyph = 40, space = 16;
    const width = glyph + space + context.measureText(handle).width;
    instagramGlyph(context, center - width / 2, footer - glyph + 8, glyph);
    context.fillStyle = card.accent;
    context.textAlign = "left";
    context.fillText(handle, center - width / 2 + glyph + space, footer);
    context.textAlign = "center";
  }
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function ReportTools({
  token,
  locale,
  tone,
  colors,
  brand,
  paletteLabel,
  swatchNames,
  seasonLine,
  gold,
  traits,
  shareText,
  logo,
  instagram,
}: {
  token: string;
  locale: string;
  tone: Tone;
  colors: string[];
  brand: string;
  paletteLabel?: string;
  swatchNames?: string[];
  seasonLine?: string;
  gold?: string;
  traits?: string[];
  /** The conclusion as text, sent with the card when sharing. */
  shareText?: string;
  logo?: string;
  instagram?: string;
}) {
  const copy = experience(locale);
  const text = mobileText(locale);
  const [status, setStatus] = useState("");
  // On phones without a share sheet (or inside apps that block downloads) the card is shown as
  // a plain image, which every phone browser lets the customer press and hold to save.
  const [preview, setPreview] = useState<string | null>(null);
  function closePreview() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
  }
  async function card(share: boolean) {
    setStatus("");
    try {
      const blob = await makeCard({
        colors,
        label: paletteLabel ?? (tone === "uncertain" ? copy.unsure : copy.own),
        names: swatchNames,
        line: seasonLine,
        kicker: seasonLine ? (locale === "en-US" ? "Your color season" : "Musim warna Anda") : undefined,
        gold: gold ? { label: locale === "en-US" ? "Best gold" : "Emas terbaik", name: gold } : undefined,
        traits,
        logo,
        instagram,
      });
      if (!blob) throw new Error("card");
      const file = new File([blob], "sinar-fajar-palette.png", {
        type: "image/png",
      });
      if (share) {
        // The conclusion card with its summary text; phones that cannot share files still share the text.
        const payload = navigator.canShare?.({ files: [file] })
          ? { files: [file], title: brand, text: shareText }
          : shareText && "share" in navigator ? { title: brand, text: shareText } : null;
        if (!payload) throw new Error("share");
        void visibleEvent(token, "report_share_initiated");
        await navigator.share(payload);
      } else if (navigator.maxTouchPoints > 0) {
        // Phones: the share sheet offers "Save Image" (to Photos); a download would land in Files.
        void visibleEvent(token, "results_saved");
        if (navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: brand });
            return;
          } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") return;
          }
        }
        setPreview(URL.createObjectURL(file));
      } else {
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        void visibleEvent(token, "results_saved");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setStatus(copy.sharedError);
    }
  }
  return (
    <div className="mobile-tools">
      <div className="controls">
        <button className="action" data-track="report-share" onClick={() => void card(true)}>
          {copy.share}
        </button>
        <button className="choice" data-track="report-save" onClick={() => void card(false)}>
          {copy.save}
        </button>
      </div>
      <p role="status">{status}</p>
      {preview && (
        <div className="staff-card palette-save" role="dialog" aria-modal="true" aria-label={copy.save}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local blob the customer saves by long-press */}
          <img src={preview} alt={paletteLabel ?? brand} />
          <p className="staff-card-hint">{text.saveHint}</p>
          <button className="action" onClick={closePreview}>{text.close}</button>
        </div>
      )}
    </div>
  );
}

/** The social link and the marketing choice, kept at the end of the report. */
export function ReportPreferences({ token, locale, social }: { token: string; locale: string; social?: string }) {
  const text = mobileText(locale);
  const [status, setStatus] = useState("");
  async function act(input: object) {
    setStatus("");
    try {
      await mobileAction(token, input);
      setStatus(text.updated);
    } catch {
      setStatus(text.failure);
    }
  }
  return (
    <div className="mobile-tools">
      {social && (
        <p>
          <a
            className="text-button"
            data-track="report-social"
            href={social}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void visibleEvent(token, "social_link_clicked")}
          >
            {text.social}
          </a>
        </p>
      )}
      <details>
        <summary>{text.marketing}</summary>
        <div className="controls">
          <button className="choice" onClick={() => void act({ action: "marketing", granted: true })}>{text.optIn}</button>
          <button className="choice" onClick={() => void act({ action: "marketing", granted: false })}>{text.optOut}</button>
        </div>
      </details>
      <p role="status">{status}</p>
    </div>
  );
}
