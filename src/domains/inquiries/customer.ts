import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { reportScope } from "../sessions/service";
import { writeEvent } from "../analytics/events";
import { isRegistered } from "../sessions/registration";

export const customerAction = z.discriminatedUnion("action", [
  // "Contact me later" is the only request; in-store help happens face to face (2026-12-15).
  z
    .object({
      action: z.literal("inquiry"),
      sku: z.string().min(1).max(64),
      runId: z.uuid(),
      mode: z.literal("later"),
      email: z.email().max(254).optional(),
      contact: z.enum(["email", "whatsapp"]).optional(),
    })
    .strict(),
  // The customer turns the phone to staff with one piece on screen: the in-store engagement signal.
  z.object({ action: z.literal("show_staff"), sku: z.string().min(1).max(64), runId: z.uuid() }).strict(),
  z
    .object({
      action: z.enum(["feedback", "relevance"]),
      rating: z.number().int().min(1).max(5),
    })
    .strict(),
  z.object({ action: z.literal("marketing"), granted: z.boolean() }).strict(),
]);

export async function submitCustomerAction(
  token: string,
  input: z.output<typeof customerAction>,
) {
  return db.$transaction(async (tx) => {
    const session = await reportScope(token, tx);
    await tx.$queryRaw`SELECT id FROM "CustomerSession" WHERE id = ${session.id}::uuid FOR UPDATE`;
    const scope = {
      sessionId: session.id,
      organizationId: session.organizationId,
    };
    const track = (
      name: string,
      reference?: { productId: string; runId: string; rank: number },
    ) =>
      writeEvent(tx, session, "MOBILE", {
        id: randomUUID(),
        name,
        occurredAt: new Date(),
        ...reference,
      });
    if ("rating" in input) {
      const subject = input.action === "relevance" ? "relevance" : "discovery";
      if (
        subject === "relevance" &&
        !(await tx.interactionEvent.findFirst({
          where: { ...scope, name: "recommendation_impression" },
          select: { id: true },
        }))
      )
        throw new HttpError(409, "recommendation_required");
      const previous = await tx.feedback.findFirst({
        where: { ...scope, subject },
      });
      if (previous)
        await tx.feedback.update({
          where: { id: previous.id },
          data: { rating: input.rating },
        });
      else {
        await tx.feedback.create({
          data: { ...scope, subject, rating: input.rating },
        });
        await track(
          subject === "relevance"
            ? "relevance_submitted"
            : "feedback_submitted",
        );
      }
      return { saved: true };
    }
    if (input.action === "marketing") {
      if (!input.granted) await tx.productInquiry.updateMany({ where: { ...scope, contactEmail: { not: null } }, data: { contactEmail: null } });
      const consent = await tx.consent.findFirst({
        where: { ...scope, purpose: "marketing" },
        orderBy: { createdAt: "desc" },
      });
      if (consent?.granted !== input.granted) {
        await tx.consent.create({
          data: {
            ...scope,
            purpose: "marketing",
            version: "mobile-v1",
            granted: input.granted,
          },
        });
        await tx.privacyAudit.create({ data: { organizationId: session.organizationId, storeId: session.storeId, action: input.granted ? "marketing_opt_in" : "marketing_withdrawal" } });
        await track(input.granted ? "marketing_opt_in" : "marketing_opt_out");
      }
      return { saved: true };
    }
    const item = await tx.recommendationItem.findFirst({
      where: {
        organizationId: scope.organizationId,
        runId: input.runId,
        run: { sessionId: session.id, status: "COMPLETE" },
        product: {
          sku: input.sku,
          archived: false,
        },
      },
    });
    if (!item) throw new HttpError(409, "product_unavailable");
    const reference = { productId: item.productId, runId: input.runId, rank: item.rank };
    if (input.action === "show_staff") {
      await track("staff_card_shown", reference);
      return { saved: true };
    }
    const whatsapp = input.contact === "whatsapp";
    // WhatsApp follow-ups go to the phone number the customer registered with.
    if (whatsapp && !(await isRegistered(session, tx))) throw new HttpError(400, "contact_required");
    if (!whatsapp && !input.email) throw new HttpError(400, "contact_required");
    const where = { ...scope, productId: item.productId };
    const previous = await tx.productInquiry.findFirst({
      where: { ...where, channel: "later", fulfillmentState: { notIn: ["COMPLETED", "CANCELLED"] } },
    });
    if (!previous) {
      await tx.productInquiry.create({
        data: {
          ...where,
          channel: "later",
          status: whatsapp ? "contact_whatsapp" : "contact_later",
          contactEmail: whatsapp ? null : input.email,
        },
      });
      await track("product_inquiry_requested", reference);
    }
    return { saved: true };
  });
}
