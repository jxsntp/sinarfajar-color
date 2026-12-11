"use client";
import { useInteractionTracking } from "@/lib/interaction-tracking";

/** Records presses on data-track controls of the mobile report for this report token. */
export function InteractionTracker({ token }: { token: string }) {
  useInteractionTracking(token);
  return null;
}
