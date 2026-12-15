export async function operationsRequest<T>(
  url: string,
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(
    url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal,
        }
      : { cache: "no-store", signal },
  );
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error.code);
  return payload.data as T;
}
const messages: Record<string, string> = {
  already_assigned: "Another associate has claimed this request.",
  request_changed: "The request changed. The queue has been refreshed.",
  invalid_transition: "That action is unavailable in the current state.",
  tryon_not_ready: "Mark the request ready before confirming the try-on.",
  assigned_matching_tryon_required:
    "Scan the SKU shown on your assigned try-on request.",
  invalid_product_label:
    "Use an SKU, catalog barcode or Sinar Fajar product QR.",
  product_unavailable: "No active catalog product matches that label.",
  request_not_completed: "Complete the request before recording whether the customer bought it.",
  report_unavailable: "That report wasn't found, has expired, or belongs to another store.",
  invalid_request: "Scan the customer's report QR or paste the report link.",
  outcome_recorded: "The purchase outcome for this request is already recorded.",
};
export function operationError(error: unknown) {
  return error instanceof Error && messages[error.message]
    ? messages[error.message]
    : "The operation could not be saved. Try again.";
}
