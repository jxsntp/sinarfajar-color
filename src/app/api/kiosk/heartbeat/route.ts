import { db } from "@/lib/db";
import { digest } from "@/lib/credentials";
import { endpoint, HttpError } from "@/lib/http";
import { deviceKey } from "@/lib/kiosk-http";
import { networkQuota } from "@/lib/security";

export const POST = (req: Request) =>
  endpoint("kiosk.heartbeat", async () => {
    await networkQuota(req, "kiosk-heartbeat", 600);
    const keyHash = digest(await deviceKey(req), "device");
    // One round trip: check the device and refresh lastSeenAt at most every 45 seconds.
    const [device] = await db.$queryRaw<{ id: string }[]>`
      WITH device AS (
        SELECT id, "lastSeenAt" FROM "Device"
        WHERE "keyHash" = ${keyHash} AND kind = 'KIOSK' AND "revokedAt" IS NULL AND "expiresAt" > now()
      ), seen AS (
        UPDATE "Device" d SET "lastSeenAt" = now(), "updatedAt" = now() FROM device
        WHERE d.id = device.id AND (device."lastSeenAt" IS NULL OR device."lastSeenAt" < now() - interval '45 seconds')
      )
      SELECT id FROM device`;
    if (!device) throw new HttpError(401, "invalid_device");
    return { connected: true };
  });
