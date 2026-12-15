import { z } from "zod";
import { env } from "@/lib/env";
import { endpoint } from "@/lib/http";
import { networkQuota, verifySignedJob } from "@/lib/security";
import { enforceRetention } from "@/domains/privacy/service";

// Store alert dispatch was removed (2026-12-14); retention is the only scheduled job.
const input = z.object({ action: z.literal("retention") }).strict();
export const POST = (req: Request) => endpoint("jobs.execute", async () => {
  await networkQuota(req, "internal-jobs", 180);
  input.parse(await verifySignedJob(req, env().INBOUND_JOB_SECRET));
  return enforceRetention();
});
