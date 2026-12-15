import type { CSSProperties } from "react";
import { mobileSession } from "@/domains/sessions/report";
import { brandFor, markFor, taglineFor } from "@/domains/organizations/branding";
import { Wordmark } from "@/components/season";
import { InteractionTracker } from "@/components/interaction-tracker";
export const dynamic = "force-dynamic";
export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ token: string }>;
  children: React.ReactNode;
}) {
  const { token } = await params;
  const session = await mobileSession(token);
  const brand = await brandFor(session.organizationId);
  return (
    <main
      className="shell mobile-shell"
      lang={brand.locale}
      style={{ "--accent": brand.accent } as CSSProperties}
    >
      <header className="mast">
        <Wordmark name={brand.name} tagline={taglineFor(brand.slug)} mark={markFor(brand.slug)} />
      </header>
      <section className="panel narrow">{children}</section>
      <InteractionTracker token={token} />
    </main>
  );
}
