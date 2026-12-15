import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { allow, storeFilter, type StaffScope } from "../authentication/access";
import { writeEvent } from "../analytics/events";
import type { FulfillmentState, Prisma } from "@prisma/client";

/**
 * The staff queue holds only "contact me later" follow-ups (decision 2026-12-15). In-store help needs no ticket:
 * the customer shows staff the piece on their phone, and that tap is the engagement signal.
 */
export const requestKind = z.enum(["inquiry"]);
export type RequestKind = z.infer<typeof requestKind>;
export const requestCommand = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("transition"),
      id: z.uuid(),
      kind: requestKind,
      state: z.enum(["ACKNOWLEDGED", "PREPARING", "READY", "COMPLETED", "CANCELLED"]),
    })
    .strict(),
]);

const next: Record<FulfillmentState, readonly FulfillmentState[]> = {
  PENDING: ["ACKNOWLEDGED", "COMPLETED", "CANCELLED"],
  ACKNOWLEDGED: ["PREPARING", "READY", "COMPLETED", "CANCELLED"],
  PREPARING: ["READY", "COMPLETED", "CANCELLED"],
  READY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};
async function lockSession(tx: Prisma.TransactionClient, id: string, organizationId: string) {
  await tx.$queryRaw`SELECT id FROM "CustomerSession" WHERE id = ${id}::uuid AND "organizationId" = ${organizationId}::uuid FOR NO KEY UPDATE`;
}

export async function requestOperation(scope: StaffScope, input: z.infer<typeof requestCommand>) {
  allow(scope, "staff");
  return db.$transaction(async (tx) => {
    const where = { id: input.id, organizationId: scope.organizationId, session: storeFilter(scope) };
    const row = await tx.productInquiry.findFirst({
      where,
      select: { id: true, session: true, productId: true, fulfillmentState: true, assigneeId: true },
    });
    if (!row) throw new HttpError(404, "request_unavailable");
    await lockSession(tx, row.session.id, scope.organizationId);
    if (row.assigneeId && row.assigneeId !== scope.userId) throw new HttpError(409, "already_assigned");
    if (row.fulfillmentState === input.state && row.assigneeId === scope.userId) return { state: input.state };
    if (!next[row.fulfillmentState].includes(input.state)) throw new HttpError(409, "invalid_transition");
    const now = new Date();
    const update = await tx.productInquiry.updateMany({
      where: { ...where, fulfillmentState: row.fulfillmentState, assigneeId: row.assigneeId },
      data: {
        fulfillmentState: input.state,
        assigneeId: scope.userId,
        acknowledgedAt: input.state === "ACKNOWLEDGED" ? now : undefined,
        completedAt: input.state === "COMPLETED" ? now : undefined,
        cancelledAt: input.state === "CANCELLED" ? now : undefined,
      },
    });
    if (!update.count) throw new HttpError(409, "request_changed");
    await writeEvent(tx, row.session, "STAFF", {
      id: randomUUID(),
      name: "request_" + input.state.toLowerCase(),
      productId: row.productId,
      occurredAt: now,
    });
    return { state: input.state };
  });
}
