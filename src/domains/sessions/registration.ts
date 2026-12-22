import { z } from "zod";
import { db, transactionTime } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { SessionScope } from "../analytics/events";
import type { Tx } from "../catalog/service";
import { reportScope } from "./service";

/** The notice the customer agrees to when signing up to open the report (short line plus full text, 2026-12-18). */
export const registrationNotice = "registration-2026-12-18";

export const registrationInput = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().max(254).pipe(z.email()),
  phone: z.string().trim().regex(/^\+?[\d ().-]{7,30}$/)
    .transform((value) => value.replace(/[ ().-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{7,15}$/)),
  /** Ticked agreement to Sinar Fajar keeping these details; recorded as a consent. */
  agreed: z.literal(true).optional(),
}).strict();

/** Sinar Fajar collects the customer's details before the report opens (2026-12-16). */
export async function requireRegistration(session: SessionScope, tx: Tx = db) {
  if (!(await isRegistered(session, tx))) throw new HttpError(403, "registration_required");
}

export async function isRegistered(session: SessionScope, tx: Tx = db) {
  const rows = await tx.$queryRaw<{ registered: boolean }[]>`
    SELECT true AS registered FROM "CustomerRegistration"
    WHERE "organizationId" = ${session.organizationId}::uuid AND "sessionId" = ${session.id}::uuid
  `;
  return Boolean(rows[0]?.registered);
}

export async function registerTrial(token: string, data: z.infer<typeof registrationInput>) {
  return db.$transaction(async (tx) => {
    const session = await reportScope(token, tx);
    await tx.$queryRaw`SELECT id FROM "CustomerSession" WHERE id = ${session.id}::uuid AND "organizationId" = ${session.organizationId}::uuid FOR UPDATE`;
    await reportScope(token, tx);
    const scope = { organizationId: session.organizationId, sessionId: session.id };
    const analysis = await tx.colorAnalysis.findUnique({
      where: { organizationId_sessionId: scope }, select: { id: true },
    });
    // Any saved result may register; the report opens only after this (2026-12-16).
    if (!analysis) throw new HttpError(403, "result_required");
    if (data.agreed && !(await isRegistered(session, tx)))
      await tx.consent.create({ data: { ...scope, purpose: "customer_registration", version: registrationNotice, granted: true } });
    await tx.$executeRaw`
      INSERT INTO "CustomerRegistration" ("organizationId", "sessionId", "name", "email", "phone")
      VALUES (${scope.organizationId}::uuid, ${scope.sessionId}::uuid, ${data.name}, ${data.email}, ${data.phone})
      ON CONFLICT ("organizationId", "sessionId") DO NOTHING
    `;
    return { registered: true };
  }, transactionTime(15_000));
}
