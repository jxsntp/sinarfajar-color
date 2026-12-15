import Link from "next/link";
import { pageStaff } from "@/components/operations";
import { Assist } from "./assist";

export default async function AssistPage() {
  await pageStaff("staff");
  return (
    <>
      <Link prefetch={false} className="text-button" href="/staff">Back to the request queue</Link>
      <h1>Assist a customer</h1>
      <p>Scan the QR on the customer&apos;s phone report to see their season, colors and jewelry picks.</p>
      <Assist />
    </>
  );
}
