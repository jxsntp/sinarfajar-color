"use client";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { operationError, operationsRequest } from "@/lib/operations-client";
import type { customerRequests } from "@/domains/inquiries/queue";

type Queue = Awaited<ReturnType<typeof customerRequests>>;
type Request = Queue["requests"][number];
const states = {
  PENDING: "Pending",
  ACKNOWLEDGED: "Acknowledged",
  PREPARING: "Preparing",
  READY: "Ready",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
// Follow-ups need no claiming: whoever contacts the customer marks it done (2026-12-15).
const actions = ["COMPLETED", "CANCELLED"] as const;
const labels = { COMPLETED: "Contacted", CANCELLED: "Cancel" };
const duration = (seconds: number) =>
  Math.floor(seconds / 60) + " min " + (seconds % 60) + " sec";
export function StaffQueue({
  stores,
}: {
  stores: { id: string; name: string }[];
}) {
  const [storeId, setStore] = useState(stores[0].id);
  const [queue, setQueue] = useState<Queue | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [actionStatus, setActionStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const data = await operationsRequest<Queue>(
          "/api/operations/requests?storeId=" + storeId,
          undefined,
          signal,
        );
        if (!signal?.aborted) {
          setQueue(data);
          setError("");
        }
      } catch {
        if (!signal?.aborted) setError("Queue unavailable. Retrying…");
      }
    },
    [storeId],
  );
  useEffect(() => {
    const controller = new AbortController();
    const initial = setTimeout(() => void refresh(controller.signal), 0);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible")
        void refresh(controller.signal);
    }, 10000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      controller.abort();
      clearTimeout(initial);
      clearInterval(interval);
      clearInterval(clock);
    };
  }, [refresh]);
  async function send(command: object) {
    if (busy) return;
    setBusy(true);
    setActionStatus("");
    try {
      await operationsRequest("/api/operations/requests", command);
      setActionStatus("Request updated.");
    } catch (error) {
      setActionStatus(operationError(error));
    } finally {
      await refresh();
      setBusy(false);
    }
  }
  function card(request: Request) {
    const { product } = request;
    const waiting = Math.max(
      0,
      Math.floor(
        ((request.closedAt
          ? Date.parse(request.closedAt)
          : now || Date.parse(request.createdAt)) -
          Date.parse(request.createdAt)) /
          1000,
      ),
    );
    const open = request.state !== "COMPLETED" && request.state !== "CANCELLED";
    return (
      <article key={request.id} className="ops-card">
        {product.photo && (
          <Image
            unoptimized
            src={product.photo}
            width={96}
            height={96}
            alt={product.name}
          />
        )}
        <div>
          <h3>{product.name}</h3>
          <p>
            {product.sku} · {product.location || "Cabinet location unavailable"}
          </p>
          <p>
            Follow-up · <strong>{states[request.state]}</strong>
          </p>
          <p>
            <time dateTime={request.createdAt}>
              {new Date(request.createdAt).toLocaleString()}
            </time>{" "}
            · Wait {duration(waiting)}
          </p>
          {request.contactEmail && (
            <p>Follow-up email {request.contactEmail}</p>
          )}
          {request.whatsapp && (
            <p>
              <a className="text-button" href={request.whatsapp} target="_blank" rel="noopener noreferrer" data-track="queue-whatsapp">
                Message on WhatsApp
              </a>
            </p>
          )}
          {open && request.assigned !== "other" && (
            <div className="controls">
              {actions.map((state) => (
                <Button
                  key={state}
                  disabled={busy}
                  onClick={() => void send({ action: "transition", id: request.id, kind: request.kind, state })}
                >
                  {labels[state]}
                </Button>
              ))}
            </div>
          )}
        </div>
      </article>
    );
  }
  return (
    <div className="ops-portal">
      <label>
        Active store
        <select
          value={storeId}
          disabled={busy}
          onChange={(event) => {
            setQueue(null);
            setActionStatus("");
            setStore(event.target.value);
          }}
        >
          {stores.map((store) => (
            <option key={store.id} value={store.id}>
              {store.name}
            </option>
          ))}
        </select>
      </label>
      <p role="status">{error || actionStatus}</p>
      {queue && (
        <section>
          <h2>Customers to contact</h2>
          <p className="privacy-note">Customers who asked to be contacted later about a piece. Mark each one done once you have reached them.</p>
          {queue.requests.length ? <div className="ops-grid">{queue.requests.map(card)}</div> : <p>No follow-ups.</p>}
        </section>
      )}
    </div>
  );
}
