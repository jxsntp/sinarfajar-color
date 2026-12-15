"use client";
import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { RetailScanner } from "@/components/retail-scanner";
import { operationError, operationsRequest } from "@/lib/operations-client";
import type { assistView } from "@/domains/operations/assist";

type View = Awaited<ReturnType<typeof assistView>>;
const golds: Record<string, string> = { yellow: "Yellow gold", rose: "Rose gold", white: "White gold" };
const shapes: Record<string, string> = { oval: "Oval", round: "Round", square: "Square", heart: "Heart", long: "Long" };

export function Assist() {
  const [code, setCode] = useState("");
  const [view, setView] = useState<View | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function open(value: string) {
    if (!value.trim() || pending) return;
    setPending(true);
    setMessage("");
    try {
      setView(await operationsRequest<View>("/api/operations/assist", { code: value }));
      setCode("");
    } catch (error) {
      setView(null);
      setMessage(operationError(error));
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <form
        className="assist-scan"
        onSubmit={(event) => {
          event.preventDefault();
          void open(code);
        }}
      >
        <label>
          Customer report link
          <input value={code} onChange={(event) => setCode(event.target.value)} maxLength={512} autoComplete="off" />
        </label>
        <div className="controls">
          <RetailScanner label="Scan the customer's QR" onScan={(value) => void open(value)} />
          <Button type="submit" disabled={pending}>Open</Button>
        </div>
      </form>
      <p role="status">{message}</p>
      {view && (
        <section className="assist-view" aria-label="Customer color profile">
          <h2>{view.firstName ? "Helping " + view.firstName : "Customer report"}</h2>
          <p>
            Visited <time dateTime={view.visitedAt}>{new Date(view.visitedAt).toLocaleString()}</time>
            {view.openRequests ? " · " + view.openRequests + " open request" + (view.openRequests > 1 ? "s" : "") + " in the queue" : ""}
          </p>
          {view.season ? (
            <>
              <h3>{view.season.name} <small>({view.season.local})</small></h3>
              <p>{view.season.description}</p>
              <ul className="assist-swatches">
                {view.season.colors.map((color) => (
                  <li key={color.hex} title={color.name}>
                    <span style={{ backgroundColor: color.hex }} aria-hidden />
                    {color.name}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>No confirmed season on this report.</p>
          )}
          <dl className="assist-facts">
            {view.gold && (<><dt>Best gold</dt><dd>{golds[view.gold] ?? view.gold}</dd></>)}
            {view.faceShape && (<><dt>Estimated face shape</dt><dd>{shapes[view.faceShape] ?? view.faceShape}</dd></>)}
          </dl>
          <h3>Their jewelry picks</h3>
          {view.picks.length ? (
            <ul className="assist-picks">
              {view.picks.map((pick) => (
                <li key={pick.sku} className="ops-card">
                  {pick.photo && <Image unoptimized src={pick.photo} width={96} height={96} alt={pick.name} />}
                  <div>
                    <strong>{pick.name}</strong>
                    <p>{[pick.sku, pick.category, pick.gold && (golds[pick.gold.toLowerCase()] ?? pick.gold)].filter(Boolean).join(" · ")}</p>
                    <p>{pick.reason}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>The customer hasn&apos;t asked for jewelry picks on their phone yet.</p>
          )}
        </section>
      )}
    </>
  );
}
