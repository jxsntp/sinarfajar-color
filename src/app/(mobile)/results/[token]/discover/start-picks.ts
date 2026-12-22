import type { readResult } from "@/domains/recommendations/discovery";

export type PicksResult = Awaited<ReturnType<typeof readResult>>;

const started = new Map<string, Promise<PicksResult>>();
const keys = new Map<string, string>();

/** The request a customer's tap already started in this visit, if any. */
export const startedPicks = (token: string) => started.get(token);

/**
 * Asks for the customer's jewelry. Call it only from their own tap: "Open my result" after signing up, or the button
 * on the report. A page load, link or crawler never starts it. A failed request can be tapped again.
 */
export function startPicks(token: string) {
  const current = started.get(token);
  if (current) return current;
  const key = keys.get(token) ?? crypto.randomUUID();
  keys.set(token, key);
  const request = (async () => {
    const response = await fetch("/api/mobile/recommendations", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Idempotency-Key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: {} }),
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.error.code);
    if (json.data.status !== "complete") throw new Error("processing");
    return json.data as PicksResult;
  })();
  started.set(token, request);
  request.catch(() => started.delete(token));
  return request;
}
