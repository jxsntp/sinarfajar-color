import { db } from "@/lib/db";
import { photoUrl } from "../catalog/photo";
import type { StoreScope } from "../catalog/service";
import { outcomeReference } from "../operations/workflow";

/** wa.me wants the number in international form without "+": Indonesian 08… becomes 628…. */
export function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  if (digits.startsWith("8") && digits.length <= 12) return "62" + digits;
  return digits.length >= 8 ? digits : null;
}

export function whatsappLink(phone: string, name: string, product: string) {
  const number = whatsappNumber(phone);
  if (!number) return null;
  const message = `Halo ${name}, ini Sinar Fajar. Anda meminta kami menghubungi Anda tentang ${product}.`;
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(message);
}

export async function customerRequests(scope: StoreScope, userId: string) {
  const { organizationId, storeId } = scope;
  const where = { organizationId, session: { organizationId, storeId } };
  const durations = new Date(Date.now() - 86400000);
  const scoped = {
    ...where,
    OR: [
      {
        fulfillmentState: {
          notIn: ["COMPLETED", "CANCELLED"] as ("COMPLETED" | "CANCELLED")[],
        },
      },
      { updatedAt: { gte: durations } },
    ],
  };
  const select = {
    id: true,
    sessionId: true,
    fulfillmentState: true,
    assigneeId: true,
    createdAt: true,
    acknowledgedAt: true,
    completedAt: true,
    cancelledAt: true,
    productId: true,
    product: {
      select: {
        sku: true,
        name: true,
        images: {
          orderBy: { createdAt: "asc" as const },
          take: 1,
          select: { storagePath: true },
        },
        stock: {
          where: { organizationId, storeId },
          take: 1,
          select: { displayLocation: true },
        },
      },
    },
  } as const;
  const ordering = [
    { fulfillmentState: "asc" as const },
    { createdAt: "asc" as const },
  ];
  const [inquiries, tryOns] = await Promise.all([
    db.productInquiry.findMany({
      where: scoped,
      select: { ...select, channel: true, status: true, contactEmail: true },
      orderBy: ordering,
      take: 80,
    }),
    db.tryOn.findMany({
      where: scoped,
      select: { ...select, source: true, customerConfirmedAt: true },
      orderBy: ordering,
      take: 80,
    }),
  ]);
  // Purchase outcomes of completed requests: staff sales by reference, and recorded "didn't buy" events.
  const completed = [...inquiries, ...tryOns].filter((row) => row.fulfillmentState === "COMPLETED");
  const [sales, declined] = completed.length
    ? await Promise.all([
        db.transaction.findMany({
          where: { organizationId, storeId, source: "staff", externalRef: { in: completed.map((row) => outcomeReference(row.id)) } },
          select: { externalRef: true },
        }),
        db.interactionEvent.findMany({
          where: {
            organizationId,
            sessionId: { in: completed.map((row) => row.sessionId) },
            name: "request_not_purchased",
          },
          select: { sessionId: true, productId: true },
        }),
      ])
    : [[], []];
  // WhatsApp follow-ups use the phone number the customer registered with.
  const whatsappSessions = inquiries.filter((row) => row.status === "contact_whatsapp").map((row) => row.sessionId);
  const registrations = whatsappSessions.length
    ? await db.customerRegistration.findMany({
        where: { organizationId, sessionId: { in: whatsappSessions } },
        select: { sessionId: true, name: true, phone: true },
      })
    : [];
  const contacts = new Map(registrations.map((row) => [row.sessionId, row]));
  const bought = new Set(sales.map((sale) => sale.externalRef));
  const notBought = new Set(declined.map((e) => e.sessionId + ":" + e.productId));
  const outcome = (row: { id: string; sessionId: string; productId: string; fulfillmentState: string }) =>
    row.fulfillmentState !== "COMPLETED"
      ? null
      : bought.has(outcomeReference(row.id))
        ? ("bought" as const)
        : notBought.has(row.sessionId + ":" + row.productId)
          ? ("not_bought" as const)
          : ("open" as const);
  const summarize = (
    row: (typeof inquiries)[number] | (typeof tryOns)[number],
  ) => ({
    id: row.id,
    sessionId: row.sessionId,
    state: row.fulfillmentState,
    assigned:
      row.assigneeId === null
        ? "open"
        : row.assigneeId === userId
          ? "you"
          : "other",
    kind: "channel" in row ? ("inquiry" as const) : ("tryon" as const),
    channel:
      "channel" in row
        ? row.channel
        : row.source === "staff"
          ? "staff"
          : "in_store",
    contactEmail: "contactEmail" in row ? row.contactEmail : null,
    whatsapp: (() => {
      const contact = "status" in row && row.status === "contact_whatsapp" ? contacts.get(row.sessionId) : undefined;
      return contact ? whatsappLink(contact.phone, contact.name, row.product.name) : null;
    })(),
    customerConfirmed:
      "customerConfirmedAt" in row && !!row.customerConfirmedAt,
    createdAt: row.createdAt.toISOString(),
    closedAt: (row.completedAt ?? row.cancelledAt)?.toISOString() ?? null,
    // Later follow-ups happen outside the store, so they carry no in-store purchase outcome.
    outcome: "channel" in row && row.channel !== "in_store" ? null : outcome(row),
    product: {
      name: row.product.name,
      sku: row.product.sku,
      photo: row.product.images[0]
        ? photoUrl(row.product.images[0].storagePath)
        : null,
      location: row.product.stock[0]?.displayLocation ?? null,
    },
  });
  return {
    requests: [...inquiries, ...tryOns]
      .map(summarize)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}
