import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { issue, digest } from "@/lib/credentials";
import { HttpError } from "@/lib/http";

const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

/**
 * Whether a kiosk on this host may connect itself without a device key: only in development, only on a
 * loopback address, and not when LOCAL_KIOSK_AUTOCONNECT=false (browser tests that cover manual enrollment).
 */
export function localKioskAllowed(host: string | null | undefined) {
  const config = env();
  return config.APP_ENV === "development" && config.LOCAL_KIOSK_AUTOCONNECT && !!host && loopbackHost.test(host);
}

/** Registers a kiosk for this browser in the client organization's first store and returns its key. */
export async function registerLocalKiosk(host: string | null | undefined) {
  if (!localKioskAllowed(host)) throw new HttpError(401, "credential_required");
  const store = await db.store.findFirst({
    where: { organization: { slug: env().CLIENT_SLUG } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, organizationId: true },
  });
  if (!store) throw new HttpError(404, "unknown_store");
  const credential = issue("device");
  const device = await db.device.create({
    data: {
      organizationId: store.organizationId, storeId: store.id, kind: "KIOSK", label: "Local development kiosk",
      expiresAt: new Date(Date.now() + env().DEVICE_TTL_DAYS * 86400000), keyHash: digest(credential, "device"),
    },
    select: { expiresAt: true },
  });
  return { credential, expiresAt: device.expiresAt };
}
