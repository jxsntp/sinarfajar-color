"use client";
import { ColorFit } from "@/components/color-fit";
import { visibleEvent } from "@/lib/client-events";
import { seasonCopy } from "@/domains/sessions/season-copy";

/** The "do these colors suit you?" question on the mobile report. */
export function ReportFit({ token, locale }: { token: string; locale: string }) {
  return <ColorFit text={seasonCopy(locale)} onAnswer={(name) => void visibleEvent(token, name)} />;
}
