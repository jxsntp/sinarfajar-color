import { endpoint, requireOrigin } from "@/lib/http";
import { currentStaff } from "@/domains/authentication/staff";
import { assistInput, assistView } from "@/domains/operations/assist";

// POST so the customer's report link never appears in a URL or server log.
export const POST = (req: Request) =>
  endpoint("staff.assist", async () => {
    requireOrigin(req);
    const staff = await currentStaff("staff");
    return assistView(staff, assistInput.parse(await req.json()).code);
  });
