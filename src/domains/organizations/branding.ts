import { cache } from "react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const pilot = {
  slug: "sinar-fajar",
  name: "Sinar Fajar",
  locale: "id-ID",
  accent: "#861E2C",
  /** The script line under the wordmark. */
  tagline: "Signature",
  /** The SF sunburst logo, served from public/. */
  mark: "/brand/sinar-fajar-mark.webp",
  /** The Instagram handle printed on the saved palette card. */
  instagram: "sinarfajargold",
};
/** The wordmark tagline for an organization, when it has one. */
export const taglineFor = (slug: string) => slug === pilot.slug ? pilot.tagline : undefined;
/** The organization's logo image, when it has one. */
export const markFor = (slug: string) => slug === pilot.slug ? pilot.mark : undefined;
/** The organization's Instagram handle (without @), when it has one. */
export const instagramFor = (slug: string) => slug === pilot.slug ? pilot.instagram : undefined;
/** One lookup per server render, shared by a layout and its page. */
export const brandFor = cache(async (organizationId?: string) => {
  const where = organizationId
    ? { id: organizationId }
    : { slug: env().CLIENT_SLUG };
  return db.organization.findUniqueOrThrow({
    where,
    select: { name: true, locale: true, accent: true, slug: true },
  });
});
export const copy = {
  "id-ID": {
    studio: "Studio Warna",
    compare: "Bandingkan palet",
    staff: "Masuk staf",
    result: "Palet pribadi Anda",
    begin: "Mulai sesi",
    warm: "Hangat",
    cool: "Sejuk",
    neutral: "Netral",
    uncertain: "Belum yakin",
    reset: "Akhiri sesi",
    scan: "Pindai untuk membuka laporan",
    select: "Simpan palet",
    enroll: "Hubungkan perangkat",
    key: "Kode perangkat",
    choose: "Pilih nuansa yang Anda sukai.",
    offline: "Permintaan gagal. Silakan coba lagi.",
    waiting: "Memproses…",
    expired: "Sesi berakhir. Mulai sesi baru.",
  },
  "en-US": {
    studio: "Color Studio",
    compare: "Compare palettes",
    staff: "Staff sign in",
    result: "Your personal palette",
    begin: "Start session",
    warm: "Warm",
    cool: "Cool",
    neutral: "Neutral",
    uncertain: "Unsure",
    reset: "End session",
    scan: "Scan to open your report",
    select: "Save palette",
    enroll: "Connect device",
    key: "Device key",
    choose: "Choose the tones you prefer.",
    offline: "Request failed. Please try again.",
    waiting: "Working…",
    expired: "Session ended. Start a new session.",
  },
};
export const messages = (locale: string) =>
  copy[locale === "id-ID" ? "id-ID" : "en-US"];
