import type { DeviceKind } from "@prisma/client";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { issue, digest } from "@/lib/credentials";
import { HttpError } from "@/lib/http";
import { allow, type StaffScope } from "../authentication/access";
export async function registerDevice(
  scope: StaffScope,
  storeId: string,
  label: string,
  kind: DeviceKind,
) {
  allow(scope, "admin");
  const store = await db.store.findFirst({
    where: { id: storeId, organizationId: scope.organizationId },
  });
  if (!store) throw new HttpError(404, "unknown_store");
  const prefix = kind === "KIOSK" ? "device" : "pos";
  const credential = issue(prefix);
  const device = await db.device.create({
    data: {
      organizationId: scope.organizationId,
      storeId,
      kind,
      label,
      expiresAt: new Date(Date.now() + env().DEVICE_TTL_DAYS * 86400000),
      keyHash: digest(credential, prefix),
    },
    select: { id: true, expiresAt: true },
  });
  return { deviceId: device.id, expiresAt: device.expiresAt, credential };
}
export async function revokeDevice(scope: StaffScope, id: string) {
  allow(scope, "admin");
  const result = await db.device.updateMany({
    where: { id, organizationId: scope.organizationId },
    data: { revokedAt: new Date() },
  });
  if (!result.count) throw new HttpError(404, "unknown_device");
  return { revoked: true };
}
/** The active kiosk this browser is enrolled as, within the staff member's organization. */
export async function enrolledKiosk(scope: StaffScope, deviceKey: string | undefined) {
  if (!deviceKey) return null;
  return db.device.findFirst({
    where: {
      organizationId: scope.organizationId, keyHash: digest(deviceKey, "device"), kind: "KIOSK",
      revokedAt: null, expiresAt: { gt: new Date() },
    },
    select: { id: true, label: true },
  });
}
/** The active kiosk for a device credential, in any organization. */
export async function activeKiosk(deviceKey: string | undefined) {
  if (!deviceKey) return null;
  return db.device.findFirst({
    where: { keyHash: digest(deviceKey, "device"), kind: "KIOSK", revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true },
  });
}

/** The organization's kiosks and POS devices for the admin dashboard, newest first. Keys are never returned. */
export async function listDevices(scope: StaffScope) {
  allow(scope, "admin");
  const devices = await db.device.findMany({
    where: { organizationId: scope.organizationId },
    orderBy: [{ revokedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    take: 200,
    select: {
      id: true, label: true, kind: true, createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true,
      store: { select: { name: true } },
    },
  });
  const now = Date.now();
  return devices.map(({ store, ...device }) => ({
    ...device,
    store: store.name,
    status: device.revokedAt ? "revoked" as const : device.expiresAt.getTime() <= now ? "expired" as const : "active" as const,
  }));
}
export async function renameDevice(scope: StaffScope, id: string, label: string) {
  allow(scope, "admin");
  const result = await db.device.updateMany({ where: { id, organizationId: scope.organizationId }, data: { label } });
  if (!result.count) throw new HttpError(404, "unknown_device");
  return { id, label };
}
/**
 * Replaces a device's key and renews its expiry. The old key stops working at once, so the kiosk or POS
 * must be connected again with the new key. A revoked device cannot be renewed; register a new one.
 */
export async function rotateDeviceKey(scope: StaffScope, id: string) {
  allow(scope, "admin");
  const device = await db.device.findFirst({
    where: { id, organizationId: scope.organizationId, revokedAt: null },
    select: { kind: true },
  });
  if (!device) throw new HttpError(404, "unknown_device");
  const prefix = device.kind === "KIOSK" ? "device" : "pos";
  const credential = issue(prefix);
  const expiresAt = new Date(Date.now() + env().DEVICE_TTL_DAYS * 86400000);
  await db.device.update({ where: { id }, data: { keyHash: digest(credential, prefix), expiresAt } });
  return { deviceId: id, expiresAt, credential };
}
