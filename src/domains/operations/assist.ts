import { z } from "zod";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { digest } from "@/lib/credentials";
import { allow, type StaffScope } from "../authentication/access";
import { readTrial } from "../color-analysis/result";
import { seasonFor, type SeasonId } from "../color-analysis/seasons";
import { photoUrl } from "../catalog/photo";
import { stylingReason } from "../recommendations/reason-copy";
import { operationStore } from "./store";

/** A scanned report QR is the full report link; staff can also paste the link or the bare token. */
export const assistInput = z.object({ code: z.string().trim().min(16).max(512) }).strict();

export function reportToken(code: string) {
  const fromLink = /\/results\/([A-Za-z0-9_-]{16,})/.exec(code)?.[1];
  const token = fromLink ?? code;
  return /^[A-Za-z0-9_-]{16,256}$/.test(token) ? token : null;
}

/**
 * Staff assist view: what a sales associate needs to help a customer who shows their report QR in
 * the store. It reads the report without opening it as the customer (no QR handoff is recorded),
 * never runs recommendations or AI, and logs who viewed it.
 */
export async function assistView(scope: StaffScope, code: string) {
  allow(scope, "staff");
  const token = reportToken(code);
  if (!token) throw new HttpError(404, "report_unavailable");
  let tokenHash: string;
  try {
    tokenHash = digest(token, "report");
  } catch {
    throw new HttpError(404, "report_unavailable");
  }
  const row = await db.mobileReportToken.findFirst({
    where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { session: { select: { id: true, organizationId: true, storeId: true, createdAt: true } } },
  });
  if (!row || row.session.organizationId !== scope.organizationId) throw new HttpError(404, "report_unavailable");
  const session = row.session;
  await operationStore(scope, session.storeId);
  const [analysis, registration, run, inquiries, tryOns] = await Promise.all([
    db.colorAnalysis.findUnique({
      where: { organizationId_sessionId: { organizationId: session.organizationId, sessionId: session.id } },
      select: { paletteSnapshot: true, metal: true },
    }),
    db.customerRegistration.findUnique({
      where: { organizationId_sessionId: { organizationId: session.organizationId, sessionId: session.id } },
      select: { name: true },
    }),
    db.recommendationRun.findFirst({
      where: { organizationId: session.organizationId, sessionId: session.id, status: "COMPLETE" },
      orderBy: { createdAt: "desc" },
      select: {
        items: {
          orderBy: { rank: "asc" },
          select: {
            rank: true, reason: true,
            product: { select: { sku: true, name: true, category: true, goldColor: true, archived: true, images: { select: { storagePath: true }, take: 1 } } },
          },
        },
      },
    }),
    db.productInquiry.count({ where: { organizationId: session.organizationId, sessionId: session.id, fulfillmentState: { notIn: ["COMPLETED", "CANCELLED"] } } }),
    db.tryOn.count({ where: { organizationId: session.organizationId, sessionId: session.id, fulfillmentState: { notIn: ["COMPLETED", "CANCELLED"] } } }),
  ]);
  await db.privacyAudit.create({
    data: { organizationId: session.organizationId, storeId: session.storeId, actorId: scope.userId, action: "assist_report_viewed" },
  });
  const trial = readTrial(analysis?.paletteSnapshot);
  const season = trial?.season ? seasonFor(trial.season as SeasonId) : null;
  return {
    sessionId: session.id,
    visitedAt: session.createdAt.toISOString(),
    // First name only: enough to greet the customer.
    firstName: registration?.name.trim().split(/\s+/)[0] ?? null,
    season: season ? { name: season.name.en, local: season.name.id, description: season.description.en, colors: season.colors.slice(0, 8).map((c) => ({ hex: c.hex, name: c.name.en })) } : null,
    palette: trial?.swatches.map((s) => ({ hex: s.display, name: s.label.en })) ?? [],
    gold: trial?.gold ?? analysis?.metal ?? null,
    faceShape: trial?.face?.shape ?? null,
    picks: (run?.items ?? []).filter((item) => !item.product.archived).map((item) => ({
      rank: item.rank,
      sku: item.product.sku,
      name: item.product.name,
      category: item.product.category,
      gold: item.product.goldColor,
      photo: item.product.images[0] ? photoUrl(item.product.images[0].storagePath) : null,
      reason: stylingReason(item.reason, "en-US"),
    })),
    openRequests: inquiries + tryOns,
  };
}
