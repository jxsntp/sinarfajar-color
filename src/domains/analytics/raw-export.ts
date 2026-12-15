import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { allow, type StaffScope } from "../authentication/access";
import { outcomeReference } from "../operations/workflow";
import { csvRow } from "./csv";
import { dayStart, type Filters } from "./report";

/**
 * Row-level CSV exports for offline analysis (case studies, pilots). Rows are keyed by the session id, which is
 * pseudonymous: names, emails and phone numbers are never exported here. Times are store-local (WIB, UTC+7).
 */

const dayMs = 86400000;
const offset = 7 * 3600000;
const maxRows = 100000;
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-12-15 14:05" in WIB. */
export const localTime = (date: Date | null | undefined) =>
  date ? new Date(date.getTime() + offset).toISOString().slice(0, 16).replace("T", " ") : "";
const localHour = (date: Date) => new Date(date.getTime() + offset).getUTCHours();
const localWeekday = (date: Date) => weekdays[new Date(date.getTime() + offset).getUTCDay()];
const minutesBetween = (from: Date, to: Date | null | undefined) =>
  to ? Math.round(((to.getTime() - from.getTime()) / 60000) * 10) / 10 : "";

async function window(scope: StaffScope, filter: Filters) {
  allow(scope, "dashboard");
  if (scope.storeId && filter.store && scope.storeId !== filter.store) throw new HttpError(404, "store_unavailable");
  const stores = await db.store.findMany({
    where: { organizationId: scope.organizationId, id: scope.storeId ?? filter.store },
    select: { id: true, name: true },
  });
  if (filter.store && !stores.length) throw new HttpError(404, "store_unavailable");
  const start = dayStart(filter.from);
  const end = new Date(dayStart(filter.to).getTime() + dayMs);
  return {
    stores: new Map(stores.map((store) => [store.id, store.name])),
    session: {
      organizationId: scope.organizationId,
      storeId: { in: stores.map((store) => store.id) },
      createdAt: { gte: start, lt: end },
      assisted: filter.assisted === undefined ? undefined : filter.assisted === "assisted",
    },
  };
}

function capped<T>(rows: T[]) {
  if (rows.length > maxRows) throw new HttpError(422, "analytics_window_too_large");
  return rows;
}

type Snapshot = { season?: string; gold?: string; face?: { shape?: string } } | null;

/** One row per kiosk session: the whole journey from kiosk to phone to staff outcome. */
export async function sessionRows(scope: StaffScope, filter: Filters) {
  const { stores, session } = await window(scope, filter);
  const rows = capped(
    await db.customerSession.findMany({
      relationLoadStrategy: "join",
      where: session,
      orderBy: { createdAt: "asc" },
      take: maxRows + 1,
      select: {
        id: true,
        storeId: true,
        createdAt: true,
        endedAt: true,
        assisted: true,
        device: { select: { label: true } },
        registration: { select: { createdAt: true } },
        consentRecords: { where: { purpose: "local_camera" }, select: { granted: true } },
        colorAnalysisRecords: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            source: true, methodVersion: true, quality: true, uncertain: true, engineCheck: true,
            metal: true, colorStyle: true, paletteSnapshot: true, createdAt: true,
          },
        },
        mobileReportTokenRecords: { select: { handedOffAt: true } },
        interactionEventRecords: { select: { name: true } },
        recommendationRunRecords: { select: { id: true } },
        productInquiryRecords: { select: { channel: true } },
        tryOnRecords: { select: { id: true } },
        storeTransactions: { where: { source: "staff" }, select: { id: true } },
        feedbackRecords: { select: { subject: true, rating: true } },
      },
    }),
  );
  const header = [
    "Session", "Started (WIB)", "Date", "Hour", "Weekday", "Store", "Kiosk", "Staff assisted",
    "Camera consent", "Result source", "Method version", "Season", "Camera vs draping", "Uncertain result",
    "Face shape", "Best gold", "Style", "Minutes to result", "QR scanned", "Minutes to QR scan",
    "Phone registered", "Recommendation runs", "Recommendation impressions", "Product clicks",
    "Product views", "Color fit yes", "Color fit no", "In-store inquiries", "Follow-up requests",
    "Try-ons", "Bought", "Didn't buy", "Recommend score (1-10)", "Recommendation relevance", "Ended (WIB)",
  ];
  return [
    csvRow(header),
    ...rows.map((row) => {
      const analysis = row.colorAnalysisRecords[0];
      const snapshot = (analysis?.paletteSnapshot ?? null) as Snapshot;
      const count = (name: string) => row.interactionEventRecords.filter((event) => event.name === name).length;
      const scanned = row.mobileReportTokenRecords
        .map((token) => token.handedOffAt)
        .filter((at): at is Date => !!at)
        .sort((a, b) => a.getTime() - b.getTime())[0];
      const rating = (subject: string) => row.feedbackRecords.find((answer) => answer.subject === subject)?.rating;
      const consent = row.consentRecords.length ? (row.consentRecords.some((c) => c.granted) ? "yes" : "no") : "";
      return csvRow([
        row.id, localTime(row.createdAt), localTime(row.createdAt).slice(0, 10), localHour(row.createdAt),
        localWeekday(row.createdAt), stores.get(row.storeId), row.device.label, row.assisted ? "yes" : "no",
        consent, analysis?.source.toLowerCase() ?? "", analysis?.methodVersion ?? "", snapshot?.season ?? "",
        analysis?.engineCheck ?? "", analysis ? (analysis.uncertain ? "yes" : "no") : "",
        snapshot?.face?.shape ?? "", snapshot?.gold ?? analysis?.metal ?? "", analysis?.colorStyle ?? "",
        analysis ? minutesBetween(row.createdAt, analysis.createdAt) : "", scanned ? "yes" : "no",
        minutesBetween(row.createdAt, scanned), row.registration ? "yes" : "no",
        row.recommendationRunRecords.length,
        count("recommendation_impression") + count("photo_recommendation_impression"),
        count("recommended_product_clicked"), count("product_detail_viewed"), count("color_fit_yes"),
        count("color_fit_no"), row.productInquiryRecords.filter((r) => r.channel === "in_store").length,
        row.productInquiryRecords.filter((r) => r.channel !== "in_store").length, row.tryOnRecords.length,
        row.storeTransactions.length, count("request_not_purchased"), rating("recommend"), rating("relevance"),
        localTime(row.endedAt),
      ]);
    }),
  ].join("\r\n");
}

/** Every tracked event, one row each. */
export async function eventRows(scope: StaffScope, filter: Filters) {
  const { session } = await window(scope, filter);
  const rows = capped(
    await db.interactionEvent.findMany({
      where: { organizationId: scope.organizationId, session },
      orderBy: { occurredAt: "asc" },
      take: maxRows + 1,
      select: {
        sessionId: true, occurredAt: true, channel: true, name: true, target: true, rank: true, runId: true,
        product: { select: { sku: true } },
      },
    }),
  );
  return [
    csvRow(["Session", "Time (WIB)", "Where", "Event", "Control", "SKU", "Rank", "Recommendation run"]),
    ...rows.map((row) =>
      csvRow([
        row.sessionId, localTime(row.occurredAt), row.channel.toLowerCase(), row.name, row.target,
        row.product?.sku, row.rank, row.runId,
      ]),
    ),
  ].join("\r\n");
}

/** Every inquiry and try-on request with its timing and recorded outcome. */
export async function requestRows(scope: StaffScope, filter: Filters) {
  const { session } = await window(scope, filter);
  const select = {
    id: true, sessionId: true, createdAt: true, acknowledgedAt: true, completedAt: true, cancelledAt: true,
    fulfillmentState: true, product: { select: { sku: true, name: true, category: true } },
  } as const;
  const where = { organizationId: scope.organizationId, session };
  const [inquiries, tryOns] = await Promise.all([
    db.productInquiry.findMany({ where, take: maxRows + 1, select: { ...select, channel: true, status: true } }),
    db.tryOn.findMany({ where, take: maxRows + 1, select: { ...select, source: true } }),
  ]);
  const all = capped([
    ...inquiries.map((row) => ({ ...row, type: "inquiry", how: row.channel, contact: row.status })),
    ...tryOns.map((row) => ({ ...row, type: "try-on", how: "in_store", contact: row.source })),
  ]).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const [sales, declined] = await Promise.all([
    db.transaction.findMany({
      where: { organizationId: scope.organizationId, source: "staff", externalRef: { in: all.map((r) => outcomeReference(r.id)) } },
      select: { externalRef: true },
    }),
    db.interactionEvent.findMany({
      where: { organizationId: scope.organizationId, name: "request_not_purchased", sessionId: { in: all.map((r) => r.sessionId) } },
      select: { sessionId: true, product: { select: { sku: true } } },
    }),
  ]);
  const bought = new Set(sales.map((sale) => sale.externalRef));
  const notBought = new Set(declined.map((row) => row.sessionId + "|" + row.product?.sku));
  return [
    csvRow([
      "Request", "Session", "Type", "How", "Contact / source", "SKU", "Product", "Category", "Requested (WIB)",
      "State", "Minutes to acknowledge", "Minutes to complete", "Cancelled (WIB)", "Outcome",
    ]),
    ...all.map((row) =>
      csvRow([
        row.id, row.sessionId, row.type, row.how, row.contact, row.product.sku, row.product.name,
        row.product.category, localTime(row.createdAt), row.fulfillmentState.toLowerCase(),
        minutesBetween(row.createdAt, row.acknowledgedAt), minutesBetween(row.createdAt, row.completedAt),
        localTime(row.cancelledAt),
        bought.has(outcomeReference(row.id))
          ? "bought"
          : row.fulfillmentState === "COMPLETED" && row.how === "in_store" && notBought.has(row.sessionId + "|" + row.product.sku)
            ? "didn't buy"
            : "",
      ]),
    ),
  ].join("\r\n");
}

/** Every survey answer: the kiosk's 1-10 recommend score and the phone's ratings. */
export async function feedbackRows(scope: StaffScope, filter: Filters) {
  const { session } = await window(scope, filter);
  const rows = capped(
    await db.feedback.findMany({
      where: { organizationId: scope.organizationId, session },
      orderBy: { createdAt: "asc" },
      take: maxRows + 1,
      select: { sessionId: true, subject: true, rating: true, createdAt: true },
    }),
  );
  return [
    csvRow(["Session", "Question", "Rating", "Scale", "Answered (WIB)"]),
    ...rows.map((row) =>
      csvRow([row.sessionId, row.subject, row.rating, row.subject === "recommend" ? "1-10" : "1-5", localTime(row.createdAt)]),
    ),
  ].join("\r\n");
}
