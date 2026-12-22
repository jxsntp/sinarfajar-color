import { db } from "@/lib/db";
import { photoUrl } from "../catalog/photo";
import type { StoreScope } from "../catalog/service";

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
  const message = `Hello ${name}, this is Sinar Fajar. You asked us to contact you about the ${product}.`;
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
  // Only "contact me later" follow-ups reach the queue; in-store help needs no ticket (2026-12-15).
  const inquiries = await db.productInquiry.findMany({
    where: scoped,
    select: { ...select, channel: true, status: true, contactEmail: true },
    orderBy: ordering,
    take: 80,
  });
  // WhatsApp follow-ups use the phone number the customer registered with.
  const whatsappSessions = inquiries.filter((row) => row.status === "contact_whatsapp").map((row) => row.sessionId);
  const registrations = whatsappSessions.length
    ? await db.customerRegistration.findMany({
        where: { organizationId, sessionId: { in: whatsappSessions } },
        select: { sessionId: true, name: true, phone: true },
      })
    : [];
  const contacts = new Map(registrations.map((row) => [row.sessionId, row]));
  const summarize = (row: (typeof inquiries)[number]) => ({
    id: row.id,
    sessionId: row.sessionId,
    state: row.fulfillmentState,
    assigned:
      row.assigneeId === null
        ? "open"
        : row.assigneeId === userId
          ? "you"
          : "other",
    kind: "inquiry" as const,
    channel: row.channel,
    contactEmail: row.contactEmail,
    whatsapp: (() => {
      const contact = row.status === "contact_whatsapp" ? contacts.get(row.sessionId) : undefined;
      return contact ? whatsappLink(contact.phone, contact.name, row.product.name) : null;
    })(),
    createdAt: row.createdAt.toISOString(),
    closedAt: (row.completedAt ?? row.cancelledAt)?.toISOString() ?? null,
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
    requests: inquiries
      .map(summarize)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}
