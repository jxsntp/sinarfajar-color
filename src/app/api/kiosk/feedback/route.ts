import { z } from "zod";
import { db } from "@/lib/db";
import { bearer, endpoint, requireOrigin } from "@/lib/http";
import { boundedJson } from "@/lib/security";
import { kioskScope } from "@/domains/sessions/service";

/** The kiosk's "how likely are you to recommend Sinar Fajar" answer (1–10); a second answer replaces the first. */
export const POST = (req: Request) =>
  endpoint("kiosk.feedback", async () => {
    requireOrigin(req);
    const token = bearer(req);
    const { rating } = z.object({ rating: z.number().int().min(1).max(10) }).strict().parse(await boundedJson(req, 256));
    return db.$transaction(async (tx) => {
      const session = await kioskScope(tx, token);
      const scope = { organizationId: session.organizationId, sessionId: session.id, subject: "recommend" };
      const previous = await tx.feedback.findFirst({ where: scope, select: { id: true } });
      if (previous) await tx.feedback.update({ where: { id: previous.id }, data: { rating } });
      else await tx.feedback.create({ data: { ...scope, rating } });
      return { saved: true };
    });
  });
