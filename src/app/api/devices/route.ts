import { z } from "zod";
import { endpoint, requireOrigin } from "@/lib/http";
import { currentStaff } from "@/domains/authentication/staff";
import { listDevices, registerDevice, renameDevice, revokeDevice, rotateDeviceKey } from "@/domains/devices/service";
export const GET = () =>
  endpoint("devices.list", async () => listDevices(await currentStaff("admin")));
export const POST = (req: Request) =>
  endpoint(
    "devices.register",
    async () => {
      requireOrigin(req);
      const scope = await currentStaff("admin");
      const input = z
        .object({
          storeId: z.uuid(),
          label: z.string().trim().min(1).max(80),
          kind: z.enum(["KIOSK", "POS"]).default("KIOSK"),
        })
        .strict()
        .parse(await req.json());
      return registerDevice(scope, input.storeId, input.label, input.kind);
    },
    201,
  );
/** Renames a device, or replaces its key with { id, rotate: true }. */
export const PATCH = (req: Request) =>
  endpoint("devices.update", async () => {
    requireOrigin(req);
    const scope = await currentStaff("admin");
    const input = z
      .union([
        z.object({ id: z.uuid(), label: z.string().trim().min(1).max(80) }).strict(),
        z.object({ id: z.uuid(), rotate: z.literal(true) }).strict(),
      ])
      .parse(await req.json());
    return "label" in input ? renameDevice(scope, input.id, input.label) : rotateDeviceKey(scope, input.id);
  });
export const DELETE = (req: Request) =>
  endpoint("devices.revoke", async () => {
    requireOrigin(req);
    const scope = await currentStaff("admin");
    const input = z
      .object({ id: z.uuid() })
      .strict()
      .parse(await req.json());
    return revokeDevice(scope, input.id);
  });
