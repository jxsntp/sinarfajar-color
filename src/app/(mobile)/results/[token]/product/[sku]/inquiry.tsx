"use client";
import { useRef, useState } from "react";
import { mobileText } from "@/domains/sessions/mobile-copy";
import { Button } from "@/components/ui/button";
import { mobileAction } from "../../report-tools";

/**
 * In the store the customer simply turns the phone to staff with this piece on screen. The tap is recorded as the
 * in-store engagement signal; staff do nothing in the app (decision 2026-12-15).
 */
export function ShowStaff({
  token,
  sku,
  runId,
  locale,
  name,
  detail,
  photo,
}: {
  token: string;
  sku: string;
  runId: string;
  locale: string;
  name: string;
  detail: string;
  photo: string | null;
}) {
  const text = mobileText(locale);
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  // Staff confirm with three quick taps on the card; customers have no reason to do this.
  const taps = useRef<number[]>([]);
  function tap() {
    if (confirmed) return;
    const now = Date.now();
    taps.current = [...taps.current.filter((at) => now - at < 900), now];
    if (taps.current.length < 3) return;
    taps.current = [];
    setConfirmed(true);
    void mobileAction(token, { action: "staff_confirmed", sku, runId }).catch(() => setConfirmed(false));
  }
  return (
    <>
      <Button
        type="button"
        className="show-staff-button"
        data-track="show-staff"
        onClick={() => {
          setOpen(true);
          // Recording never blocks the card: the customer is mid-conversation.
          void mobileAction(token, { action: "show_staff", sku, runId }).catch(() => undefined);
        }}
      >
        {text.showStaff}
      </Button>
      {open && (
        <div className="staff-card" role="dialog" aria-modal="true" aria-label={text.showStaff} onClick={(event) => {
          if (!(event.target as HTMLElement).closest("button")) tap();
        }}>
          <p className="staff-card-hint">{text.showStaffHint}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- full-screen card of an already-loaded catalog photo */}
          {photo && <img src={photo} alt={name} />}
          <h2>{name}</h2>
          <p className="staff-card-sku">{sku}</p>
          {detail && <p>{detail}</p>}
          {confirmed && <p className="staff-card-confirmed" role="status">{text.staffConfirmed}</p>}
          <Button type="button" onClick={() => setOpen(false)}>
            {text.close}
          </Button>
        </div>
      )}
    </>
  );
}

/** "Contact me later" for customers who leave: the only request that reaches the staff queue. */
export function Inquiry({
  token,
  sku,
  runId,
  locale,
  registered = false,
}: {
  token: string;
  sku: string;
  runId: string;
  locale: string;
  registered?: boolean;
}) {
  const text = mobileText(locale);
  const [contact, setContact] = useState<"whatsapp" | "email">("whatsapp");
  const [isRegistered, setRegistered] = useState(registered);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const needsDetails = contact === "whatsapp" && !isRegistered;
  return (
    <details className="inquiry-form">
      <summary>{text.later}</summary>
      <p>{text.laterHint}</p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setPending(true);
          setStatus("");
          try {
            if (needsDetails) {
              const response = await fetch("/api/mobile/registration", {
                method: "POST",
                headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
                body: JSON.stringify({ name: form.get("name"), email: form.get("email"), phone: form.get("phone") }),
              });
              if (!response.ok) throw new Error("registration_failed");
              setRegistered(true);
            }
            await mobileAction(token, {
              action: "inquiry",
              sku,
              runId,
              mode: "later",
              contact,
              email: contact === "email" ? form.get("email") : undefined,
            });
            setStatus(text.success);
          } catch {
            setStatus(text.failure);
          } finally {
            setPending(false);
          }
        }}
      >
        <label>
          {text.contactBy}
          <select value={contact} onChange={(event) => setContact(event.target.value as "whatsapp" | "email")}>
            <option value="whatsapp">{text.whatsapp}</option>
            <option value="email">{text.byEmail}</option>
          </select>
        </label>
        {needsDetails && (
          <>
            <label>{text.registrationName}<input name="name" autoComplete="name" maxLength={100} required /></label>
            <label>{text.registrationPhone}<input name="phone" type="tel" autoComplete="tel" maxLength={30} required /></label>
          </>
        )}
        {(needsDetails || contact === "email") && (
          <label>
            {text.email}
            <input required type="email" name="email" autoComplete="email" maxLength={254} />
          </label>
        )}
        <Button type="submit" disabled={pending}>
          {text.send}
        </Button>
        <p role="status">{status}</p>
      </form>
    </details>
  );
}
