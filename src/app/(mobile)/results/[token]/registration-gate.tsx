"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { mobileText } from "@/domains/sessions/mobile-copy";

/** Sinar Fajar collects the customer's name, email and phone before the report opens (2026-12-16). */
export function RegistrationGate({ token, locale }: { token: string; locale: string }) {
  const text = mobileText(locale);
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <section className="registration-gate">
      <p className="eyebrow">{text.gateKicker}</p>
      <h1>{text.gateTitle}</h1>
      <p className="gate-intro">{text.gateIntro}</p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const form = new FormData(event.currentTarget);
          setPending(true);
          setError("");
          try {
            const response = await fetch("/api/mobile/registration", {
              method: "POST",
              headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
              body: JSON.stringify({ name: form.get("name"), email: form.get("email"), phone: form.get("phone"), agreed: true }),
            });
            if (!response.ok) throw new Error("registration_failed");
            router.refresh();
          } catch {
            setError(text.gateError);
            setPending(false);
          }
        }}
      >
        <label>{text.registrationName}<input name="name" autoComplete="name" maxLength={100} required /></label>
        <label>{text.registrationEmail}<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
        <label>{text.registrationPhone}<input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} required
          pattern="\+?[0-9 ().\-]{7,30}" /></label>
        <label className="gate-agree"><input type="checkbox" name="agreed" required /><span>{text.gateAgree}</span></label>
        <Button type="submit" disabled={pending}>{pending ? text.loading : text.gateSubmit}</Button>
        <p role="status">{error}</p>
      </form>
    </section>
  );
}
