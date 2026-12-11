"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export type DeviceRow = {
  id: string;
  label: string;
  kind: "KIOSK" | "POS";
  store: string;
  status: "active" | "expired" | "revoked";
  lastSeenAt: string | null;
  expiresAt: string;
};
/** A key shown once, right after it was issued. */
type Issued = { deviceId: string; label: string; kind: DeviceRow["kind"]; credential: string };

async function call<T>(method: string, body: unknown): Promise<T> {
  const response = await fetch("/api/devices", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json?.error?.code ?? "request_failed");
  return json.data as T;
}
const when = (value: string | null) =>
  value ? new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Never";

/** Registers kiosks and POS devices, and renames, re-keys, revokes or connects existing ones. */
export function DeviceForm({ stores, devices }: { stores: { id: string; name: string }[]; devices: DeviceRow[] }) {
  const router = useRouter();
  const [issued, setIssued] = useState<Issued | null>(null);
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(work: () => Promise<string | void>) {
    setBusy(true);
    setStatus("");
    try {
      const message = await work();
      if (message) setStatus(message);
      router.refresh();
    } catch (error) {
      setStatus("Failed: " + (error instanceof Error ? error.message : "request_failed"));
    } finally {
      setBusy(false);
    }
  }
  async function connectHere(credential: string) {
    await act(async () => {
      const response = await fetch("/api/kiosk/enroll", { method: "POST", headers: { Authorization: "Bearer " + credential } });
      if (!response.ok) throw new Error("connect_failed");
      return "This browser is now connected as the kiosk. Open /kiosk to use it.";
    });
  }

  return (
    <section className="devices" aria-labelledby="devices-heading">
      <h2 id="devices-heading">Kiosks and POS devices</h2>
      {issued && (
        <div className="device-key" role="status">
          <p>
            New key for <strong>{issued.label}</strong>. It is shown only once: copy it now, or connect this browser.
            The previous key for this device no longer works.
          </p>
          <code className="break-all">{issued.credential}</code>
          <div className="device-actions">
            <Button type="button" onClick={() => void navigator.clipboard?.writeText(issued.credential).then(() => setStatus("Key copied."))}>
              Copy key
            </Button>
            {issued.kind === "KIOSK" && (
              <Button type="button" disabled={busy} onClick={() => void connectHere(issued.credential)}>
                Use this browser as this kiosk
              </Button>
            )}
            <button type="button" className="text-button" onClick={() => setIssued(null)}>Hide key</button>
          </div>
        </div>
      )}
      {status && <p role="status">{status}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Type</th>
              <th scope="col">Store</th>
              <th scope="col">Status</th>
              <th scope="col">Last seen</th>
              <th scope="col">Key expires</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {devices.length === 0 && (
              <tr><td colSpan={7}>No devices yet. Register one below.</td></tr>
            )}
            {devices.map((device) => (
              <tr key={device.id}>
                <td>
                  {editing === device.id ? (
                    <form
                      className="device-rename"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const label = String(new FormData(event.currentTarget).get("label"));
                        void act(async () => {
                          await call("PATCH", { id: device.id, label });
                          setEditing(null);
                          return "Device renamed.";
                        });
                      }}
                    >
                      <input name="label" defaultValue={device.label} maxLength={80} required aria-label="Device name" />
                      <Button type="submit" disabled={busy}>Save</Button>
                      <button type="button" className="text-button" onClick={() => setEditing(null)}>Cancel</button>
                    </form>
                  ) : device.label}
                  <br />
                  <small className="break-all">ID {device.id}</small>
                </td>
                <td>{device.kind === "KIOSK" ? "Kiosk" : "POS"}</td>
                <td>{device.store}</td>
                <td>{device.status}</td>
                <td>{when(device.lastSeenAt)}</td>
                <td>{when(device.expiresAt)}</td>
                <td>
                  {device.status !== "revoked" && (
                    <div className="device-actions">
                      <button type="button" className="text-button" disabled={busy} onClick={() => setEditing(device.id)}>
                        Rename
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm(`Issue a new key for "${device.label}"? Its current key stops working immediately.`)) return;
                          void act(async () => {
                            const data = await call<{ deviceId: string; credential: string }>("PATCH", { id: device.id, rotate: true });
                            setIssued({ ...data, label: device.label, kind: device.kind });
                          });
                        }}
                      >
                        New key
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm(`Revoke "${device.label}"? It disconnects at once and cannot be restored.`)) return;
                          void act(async () => {
                            await call("DELETE", { id: device.id });
                            return "Device revoked.";
                          });
                        }}
                      >
                        Revoke
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const payload = Object.fromEntries(new FormData(form));
          void act(async () => {
            const data = await call<{ deviceId: string; credential: string }>("POST", payload);
            setIssued({ ...data, label: String(payload.label), kind: payload.kind === "POS" ? "POS" : "KIOSK" });
            form.reset();
          });
        }}
      >
        <h3>Register a device</h3>
        <label>
          Store
          <select name="storeId">
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select name="kind" defaultValue="KIOSK">
            <option value="KIOSK">Kiosk</option>
            <option value="POS">POS</option>
          </select>
        </label>
        <label>
          Device name
          <input name="label" maxLength={80} required />
        </label>
        <Button type="submit" disabled={busy}>Register device</Button>
      </form>
    </section>
  );
}
