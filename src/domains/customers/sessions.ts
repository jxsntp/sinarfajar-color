import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { allow, type StaffScope } from "../authentication/access";
import { dayStart } from "../analytics/report";
import { readTrial } from "../color-analysis/result";
import { seasonFor, type SeasonId } from "../color-analysis/seasons";
import { photoUrl } from "../catalog/photo";

/**
 * Customer sessions for the management dashboard: who used the kiosk, what season they got, whether
 * they opened the report on their phone, the contact details they registered there, and what they
 * did with the recommended jewelry. Contact details are shown only to roles that serve customers.
 */
export const canSeeContacts = (scope: StaffScope) =>
  scope.role === "PLATFORM_ADMIN" || scope.role === "ORG_ADMIN" || scope.role === "STORE_MANAGER";

export const customerFilter = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  store: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  registered: z.enum(["yes", "no"]).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
}).strict().refine((value) => value.to >= value.from, { path: ["to"] });
export type CustomerFilter = z.output<typeof customerFilter>;

const pageSize = 50;
const jakarta = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});
export const jakartaTime = (date: Date) => jakarta.format(date);

function mask(value: string, kind: "email" | "phone" | "name") {
  if (kind === "email") return value.replace(/^(.).*(@.*)$/, "$1•••$2");
  if (kind === "phone") return value.slice(0, 3) + "•••" + value.slice(-2);
  return value.slice(0, 1) + "•••";
}

function contact(scope: StaffScope, registration: { name: string; email: string; phone: string } | null) {
  if (!registration) return null;
  if (canSeeContacts(scope)) return { ...registration, masked: false };
  return {
    name: mask(registration.name, "name"), email: mask(registration.email, "email"),
    phone: mask(registration.phone, "phone"), masked: true,
  };
}

function season(snapshot: Prisma.JsonValue | null | undefined) {
  const id = readTrial(snapshot)?.season as SeasonId | undefined;
  if (!id) return null;
  const s = seasonFor(id);
  return { id, name: s.name.en, local: s.name.id, colors: s.colors.slice(0, 6).map((c) => c.hex) };
}

const agreement: Record<string, string> = {
  confirmed: "Draping confirmed the camera",
  split: "Draping chose a nearby season",
  overruled: "Draping overruled the camera",
};

/** Latest answer to the kiosk "do these colors suit you?" question. */
function fitAnswer(events: { name: string; occurredAt: Date }[]) {
  const last = events.filter((e) => e.name === "color_fit_yes" || e.name === "color_fit_no")
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0];
  return last ? last.name === "color_fit_yes" : null;
}

function where(scope: StaffScope, filter: CustomerFilter): Prisma.CustomerSessionWhereInput {
  const to = new Date(dayStart(filter.to).getTime() + 86400000);
  const q = filter.q;
  return {
    organizationId: scope.organizationId,
    ...(scope.storeId ? { storeId: scope.storeId } : filter.store ? { storeId: filter.store } : {}),
    createdAt: { gte: dayStart(filter.from), lt: to },
    AND: [
      filter.registered === "yes" ? { registration: { isNot: null } } : {},
      filter.registered === "no" ? { registration: { is: null } } : {},
      // Contact search only for roles that may see contact details.
      q && canSeeContacts(scope) ? {
        registration: { is: { OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q.replace(/[^\d+]/g, "") || q } },
        ] } },
      } : {},
    ],
  };
}

const listEvents = ["qr_displayed", "mobile_report_opened", "color_fit_yes", "color_fit_no", "recommended_product_clicked"];

export async function customerList(scope: StaffScope, filter: CustomerFilter) {
  allow(scope, "dashboard");
  const filterWhere = where(scope, filter);
  const [total, registered, sessions, stores] = await Promise.all([
    db.customerSession.count({ where: filterWhere }),
    db.customerSession.count({ where: { ...filterWhere, registration: { isNot: null } } }),
    db.customerSession.findMany({
      relationLoadStrategy: "join",
      where: filterWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (filter.page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, storeId: true, createdAt: true, assisted: true,
        registration: { select: { name: true, email: true, phone: true } },
        colorAnalysisRecords: { select: { paletteSnapshot: true, engineCheck: true } },
        interactionEventRecords: { where: { name: { in: listEvents } }, select: { name: true, occurredAt: true } },
        _count: { select: { productInquiryRecords: true, tryOnRecords: true, storeTransactions: true, recommendationRunRecords: true } },
        feedbackRecords: { select: { rating: true } },
      },
    }),
    db.store.findMany({ where: { organizationId: scope.organizationId }, select: { id: true, name: true } }),
  ]);
  const storeName = new Map(stores.map((s) => [s.id, s.name]));
  return {
    total, registered, page: filter.page, pages: Math.max(1, Math.ceil(total / pageSize)),
    contactsVisible: canSeeContacts(scope),
    rows: sessions.map((s) => {
      const names = new Set(s.interactionEventRecords.map((e) => e.name));
      const analysis = s.colorAnalysisRecords[0];
      const ratings = s.feedbackRecords.map((f) => f.rating);
      return {
        id: s.id,
        time: jakartaTime(s.createdAt),
        store: storeName.get(s.storeId) ?? "—",
        assisted: s.assisted,
        season: season(analysis?.paletteSnapshot),
        cameraCheck: analysis?.engineCheck ? agreement[analysis.engineCheck] ?? null : null,
        suits: fitAnswer(s.interactionEventRecords),
        qrShown: names.has("qr_displayed"),
        opened: names.has("mobile_report_opened"),
        contact: contact(scope, s.registration),
        recommended: s._count.recommendationRunRecords > 0,
        clicked: names.has("recommended_product_clicked"),
        inquiries: s._count.productInquiryRecords,
        tryOns: s._count.tryOnRecords,
        purchases: s._count.storeTransactions,
        rating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
      };
    }),
  };
}

const eventLabels: Record<string, string> = {
  kiosk_session_started: "Started the kiosk",
  color_analysis_started: "Started the color analysis",
  color_analysis_completed: "Finished the color analysis",
  color_result_viewed: "Saw the season result",
  color_fit_yes: "Said the colors suit them",
  color_fit_no: "Said the colors do not suit them",
  qr_displayed: "QR code shown",
  mobile_report_opened: "Opened the report on their phone",
  report_revisited: "Came back to the report later",
  mobile_preferences_completed: "Filled in preferences",
  recommendation_requested: "Asked for jewelry recommendations",
  recommendation_generated: "Received recommendations",
  recommended_product_clicked: "Opened a recommended product",
  product_detail_viewed: "Viewed product details",
  product_inquiry_requested: "Asked about a product",
  tryon_confirmed: "Tried on a product",
  result_saved: "Saved the result",
  share_initiated: "Started sharing",
  social_link_clicked: "Clicked a social link",
};

export async function customerDetail(scope: StaffScope, id: string) {
  allow(scope, "dashboard");
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "not_found");
  // About fifteen relations: join loading fetches them in one round trip instead of one query each.
  const session = await db.customerSession.findFirst({
    relationLoadStrategy: "join",
    where: { id, organizationId: scope.organizationId, ...(scope.storeId ? { storeId: scope.storeId } : {}) },
    select: {
      id: true, storeId: true, createdAt: true, endedAt: true, assisted: true,
      device: { select: { label: true } },
      registration: { select: { name: true, email: true, phone: true, createdAt: true } },
      colorAnalysisRecords: { select: { paletteSnapshot: true, engineCheck: true, metal: true, methodVersion: true, uncertain: true, quality: true } },
      consentRecords: { select: { purpose: true, granted: true, createdAt: true }, orderBy: { createdAt: "asc" } },
      customerPreferenceRecords: { select: { style: true, occasion: true, category: true, maxBudget: true } },
      interactionEventRecords: {
        where: { name: { notIn: ["ui_interaction", "recommendation_impression"] } },
        select: { name: true, occurredAt: true, channel: true, product: { select: { sku: true, name: true } } },
        orderBy: { occurredAt: "asc" }, take: 300,
      },
      recommendationRunRecords: {
        orderBy: { createdAt: "asc" },
        select: {
          createdAt: true, strategy: true, fallback: true, preferences: true,
          items: { orderBy: { rank: "asc" }, select: { rank: true, reason: true, product: { select: productSelect } } },
        },
      },
      productInquiryRecords: { select: { createdAt: true, status: true, fulfillmentState: true, channel: true, product: { select: productSelect } } },
      tryOnRecords: { select: { createdAt: true, confirmedAt: true, fulfillmentState: true, product: { select: productSelect } } },
      storeTransactions: { select: { soldAt: true, total: true, currency: true, externalRef: true, items: { select: { quantity: true, recommended: true, product: { select: productSelect } } } } },
      feedbackRecords: { select: { rating: true, subject: true, createdAt: true } },
    },
  });
  if (!session) throw new HttpError(404, "not_found");
  const [store] = await Promise.all([
    db.store.findFirst({ where: { id: session.storeId, organizationId: scope.organizationId }, select: { name: true } }),
    // Record that contact details were viewed, without keeping the customer's identity in the audit.
    session.registration && canSeeContacts(scope)
      ? db.privacyAudit.create({ data: { organizationId: scope.organizationId, storeId: session.storeId, actorId: scope.userId, action: "customer_contact_viewed" } })
      : null,
  ]);
  const analysis = session.colorAnalysisRecords[0];
  const trial = readTrial(analysis?.paletteSnapshot);
  const clicked = session.interactionEventRecords.filter((e) => e.name === "recommended_product_clicked" && e.product).map((e) => e.product!.sku);
  const preference = session.customerPreferenceRecords[0];
  return {
    id: session.id,
    time: jakartaTime(session.createdAt),
    ended: session.endedAt ? jakartaTime(session.endedAt) : null,
    store: store?.name ?? "—",
    device: session.device.label,
    assisted: session.assisted,
    contactsVisible: canSeeContacts(scope),
    contact: contact(scope, session.registration),
    registeredAt: session.registration ? jakartaTime(session.registration.createdAt) : null,
    marketingOptIn: latestConsent(session.consentRecords, "marketing"),
    cameraConsent: latestConsent(session.consentRecords, "local_camera"),
    season: season(analysis?.paletteSnapshot),
    palette: trial?.swatches.map((s) => ({ hex: s.display, name: s.label.en })) ?? [],
    gold: trial?.gold ?? analysis?.metal ?? null,
    cameraCheck: analysis?.engineCheck ? agreement[analysis.engineCheck] ?? analysis.engineCheck : null,
    method: analysis?.methodVersion ?? null,
    suits: fitAnswer(session.interactionEventRecords),
    preferences: preference && (preference.style || preference.occasion || preference.category || preference.maxBudget) ? {
      style: preference.style, occasion: preference.occasion, category: preference.category,
      maxBudget: preference.maxBudget ? Number(preference.maxBudget) : null,
    } : null,
    recommendations: session.recommendationRunRecords.map((run) => ({
      time: jakartaTime(run.createdAt),
      strategy: run.fallback ? run.strategy + " (fallback)" : run.strategy,
      items: run.items.map((item) => ({ rank: item.rank, reason: item.reason, ...product(item.product), clicked: clicked.includes(item.product.sku) })),
    })),
    inquiries: session.productInquiryRecords.map((i) => ({ time: jakartaTime(i.createdAt), state: i.fulfillmentState.toLowerCase(), channel: i.channel.replace("_", " "), ...product(i.product) })),
    tryOns: session.tryOnRecords.map((t) => ({ time: jakartaTime(t.createdAt), confirmed: Boolean(t.confirmedAt), state: t.fulfillmentState.toLowerCase(), ...product(t.product) })),
    purchases: session.storeTransactions.map((t) => ({
      time: jakartaTime(t.soldAt), total: Number(t.total), currency: t.currency, reference: t.externalRef,
      items: t.items.map((i) => ({ quantity: i.quantity, recommended: i.recommended, ...product(i.product) })),
    })),
    feedback: session.feedbackRecords.map((f) => ({ rating: f.rating, subject: f.subject.replaceAll("_", " "), time: jakartaTime(f.createdAt) })),
    timeline: session.interactionEventRecords.map((e) => ({
      time: jakartaTime(e.occurredAt),
      where: e.channel === "KIOSK" ? "Kiosk" : e.channel === "MOBILE" ? "Phone" : "Store",
      what: (eventLabels[e.name] ?? e.name.replaceAll("_", " ")) + (e.product ? " · " + e.product.sku + " " + e.product.name : ""),
    })),
  };
}

const productSelect = { sku: true, name: true, category: true, images: { select: { storagePath: true }, take: 1 } } as const;
function product(p: { sku: string; name: string; category: string; images: { storagePath: string }[] }) {
  return { sku: p.sku, name: p.name, category: p.category, photo: p.images[0] ? photoUrl(p.images[0].storagePath) : null };
}
function latestConsent(records: { purpose: string; granted: boolean }[], purpose: string) {
  const last = records.filter((r) => r.purpose === purpose).at(-1);
  return last ? last.granted : null;
}
