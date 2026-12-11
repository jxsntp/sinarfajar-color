import { Prisma, type Channel } from "@prisma/client";
import { z } from "zod";
import { HttpError } from "@/lib/http";

export type SessionScope = {
  id: string;
  organizationId: string;
  storeId: string;
  deviceId: string;
};
export const eventInput = z
  .object({
    id: z.uuid(),
    name: z.enum([
      "color_analysis_started",
      "color_result_viewed",
      "color_fit_yes",
      "color_fit_no",
      "camera_capture_failed",
      "camera_retake",
      "camera_manual_fallback",
      "qr_displayed",
      "mobile_report_opened",
      "report_share_initiated",
      "results_saved",
      "social_link_clicked",
      "staff_session_reviewed",
      "pos_session_link_checked",
      "photo_recommendation_impression",
      "recommendation_impression",
      "recommended_product_clicked",
      "product_detail_viewed",
      "ui_interaction",
    ]),
    runId: z.uuid().optional(),
    sku: z.string().min(1).max(64).optional(),
    rank: z.number().int().min(1).max(5).optional(),
    /** The control a ui_interaction records: a fixed slug from the interface, never user text. */
    target: z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/).optional(),
    occurredAt: z.iso.datetime({ offset: true }).transform((s) => new Date(s)),
  })
  .strict()
  .refine((event) => (event.name === "ui_interaction") === (event.target !== undefined), {
    message: "ui_interaction requires a target, and only it may carry one",
    path: ["target"],
  });
const permitted = {
  KIOSK: ["color_analysis_started", "color_result_viewed", "color_fit_yes", "color_fit_no", "qr_displayed",
    "camera_capture_failed", "camera_retake", "camera_manual_fallback", "ui_interaction"],
  MOBILE: [
    "color_fit_yes",
    "color_fit_no",
    "mobile_report_opened",
    "report_share_initiated",
    "results_saved",
    "social_link_clicked",
    "photo_recommendation_impression",
    "recommendation_impression",
    "recommended_product_clicked",
    "product_detail_viewed",
    "ui_interaction",
  ],
  STAFF: ["staff_session_reviewed"],
  POS: ["pos_session_link_checked"],
} satisfies Record<Channel, string[]>;
export function checkProducer(channel: Channel, name: string) {
  if (!permitted[channel].includes(name))
    throw new HttpError(403, "event_not_permitted");
}
type ExperimentVersion = { experimentId: string; variant: string; experiment: { version: number } };
type EventData = {
  id: string;
  name: string;
  occurredAt: Date;
  runId?: string;
  rank?: number;
  productId?: string;
  target?: string;
};
export async function writeEvent(
  tx: Prisma.TransactionClient,
  session: SessionScope,
  channel: Channel,
  event: EventData,
) {
  const { organizationId, id: sessionId } = session;
  // Only ui_interaction names a control, and it always does.
  if ((event.name === "ui_interaction") !== Boolean(event.target)) throw new HttpError(400, "invalid_event_target");
  // One round trip: lock the session and read the experiment versions the event records.
  const [locked] = await tx.$queryRaw<{ assignments: ExperimentVersion[] }[]>`
    SELECT COALESCE((
      SELECT json_agg(json_build_object('experimentId', a."experimentId", 'variant', a.variant,
        'experiment', json_build_object('version', e.version)) ORDER BY a."createdAt", a.id)
      FROM "ExperimentAssignment" a
      JOIN "Experiment" e ON e.id = a."experimentId" AND e."organizationId" = a."organizationId"
      WHERE a."organizationId" = s."organizationId" AND a."sessionId" = s.id
    ), '[]'::json) AS assignments
    FROM "CustomerSession" s WHERE s.id = ${sessionId}::uuid AND s."organizationId" = ${organizationId}::uuid
    FOR NO KEY UPDATE OF s`;
  const assignments = locked?.assignments ?? [];
  if (
    [
      "qr_displayed",
      "color_result_viewed",
      "color_analysis_started",
      "photo_recommendation_impression",
      "recommended_product_clicked",
    ].includes(event.name)
  ) {
    const prior = await tx.interactionEvent.findFirst({
      where: {
        organizationId,
        sessionId,
        channel,
        name: event.name,
        runId: event.runId ?? null,
        productId: event.productId ?? null,
      },
      select: { id: true },
    });
    if (prior) return { recorded: false };
  }
  if (event.name === "mobile_report_opened") {
    const first = await tx.interactionEvent.findFirst({
      where: { organizationId, sessionId, name: event.name },
      select: { occurredAt: true },
    });
    if (
      first &&
      event.occurredAt.getTime() - first.occurredAt.getTime() >= 86400000
    ) {
      const since = new Date(event.occurredAt.getTime() - 86400000);
      const revisit = await tx.interactionEvent.findFirst({
        where: {
          organizationId,
          sessionId,
          name: "report_revisited",
          occurredAt: { gte: since },
        },
      });
      if (!revisit) event = { ...event, name: "report_revisited" };
      else return { recorded: false };
    }
  }
  const result = await tx.interactionEvent.createMany({
    data: {
      ...event,
      organizationId,
      sessionId,
      channel,
      experimentVersions: assignments,
    },
    skipDuplicates: true,
  });
  if (result.count) return { recorded: true };
  const existing = await tx.interactionEvent.findFirst({
    where: {
      organizationId,
      sessionId,
      id: event.id,
      name: event.name,
      channel,
      occurredAt: event.occurredAt,
      runId: event.runId ?? null,
      productId: event.productId ?? null,
      rank: event.rank ?? null,
    },
  });
  if (!existing) {
    // The first visible open has its own partial unique index.
    const firstOpen =
      event.name === "mobile_report_opened" &&
      (await tx.interactionEvent.findFirst({
        where: { organizationId, sessionId, channel, name: event.name },
      }));
    if (!firstOpen) throw new HttpError(409, "event_conflict");
  }
  return { recorded: false };
}
