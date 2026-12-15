import Link from "next/link";
import { cookies, headers } from "next/headers";
import { localKioskAllowed } from "@/domains/devices/development";
import { env } from "@/lib/env";
import type { CSSProperties } from "react";
import { brandFor, markFor, messages, taglineFor } from "@/domains/organizations/branding";
import { Wordmark } from "@/components/season";
import { Studio } from "./studio";
export const dynamic = "force-dynamic";
export default async function Kiosk() {
  const brand = await brandFor();
  // The kiosk speaks English to every passer-by; the phone report keeps the organization's locale.
  const locale = "en-US";
  const t = messages(locale);
  const environment = env().APP_ENV;
  const cookieStore = await cookies();
  return (
    <main
      className="shell kiosk-shell"
      lang={locale}
      style={{ "--accent": brand.accent } as CSSProperties}
    >
      <header className="mast">
        <Wordmark name={brand.name} tagline={taglineFor(brand.slug)} mark={markFor(brand.slug)} />
        {/* Enrolled kiosks hide staff sign-in from customers; staff can still open /login directly. */}
        {!cookieStore.has("inaura_device") && <Link href="/login">{t.staff}</Link>}
      </header>
      <Studio t={t} locale={locale} enrolled={cookieStore.has("inaura_device")}
        autoConnect={localKioskAllowed((await headers()).get("host"))}
        showTestReportLink={environment === "development"} />
    </main>
  );
}
