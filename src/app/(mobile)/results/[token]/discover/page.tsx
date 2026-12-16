import { redirect } from "next/navigation";
import { mobileSession } from "@/domains/sessions/report";

/** Jewelry now lives on the report itself (2026-12-16); older links land on that section. */
export default async function Discover({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  await mobileSession(token);
  redirect("/results/" + token + "#perhiasan");
}
