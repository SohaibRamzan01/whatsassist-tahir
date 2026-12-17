import { useRef } from "react";
import type { Business } from "./data";
function strings(row: unknown, keys: string) {
  return (
    row &&
    typeof row === "object" &&
    keys
      .split(" ")
      .every((k) => typeof (row as Record<string, unknown>)[k] === "string")
  );
}
function valid(b: Business) {
  return (
    strings(b, "name category greeting hours email") &&
    typeof b.assistant === "boolean" &&
    [b.chats, b.products, b.appointments, b.faqs].every(
      (a) => Array.isArray(a) && new Set(a.map((x) => x.id)).size === a.length,
    ) &&
    b.products.every(
      (p) =>
        strings(p, "id name description price stock") &&
        Number.isFinite(Number(p.price)) &&
        Number(p.price) >= 0 &&
        Number.isSafeInteger(Number(p.stock)) &&
        Number(p.stock) >= 0,
    ) &&
    b.faqs.every((q) => strings(q, "id question answer")) &&
    b.appointments.every(
      (a) =>
        strings(a, "id name service date time") &&
        /^\d{4}-\d{2}-\d{2}$/.test(a.date) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) &&
        Number.isFinite(Date.parse(a.date + "T" + a.time)),
    ) &&
    new Set(b.appointments.map((a) => a.date + "T" + a.time)).size ===
      b.appointments.length &&
    b.chats.length > 0 &&
    b.chats.every(
      (c) =>
        strings(c, "id name phone color status") &&
        ["open", "resolved"].includes(c.status) &&
        (c.pending === undefined || typeof c.pending === "boolean") &&
        (c.visitDate === undefined || typeof c.visitDate === "string") &&
        typeof c.manual === "boolean" &&
        Number.isInteger(c.unread) &&
        Array.isArray(c.messages) &&
        c.messages.every(
          (m) =>
            strings(m, "id text time role") &&
            ["owner", "assistant", "customer"].includes(m.role) &&
            (m.source === undefined ||
              ["Gemini", "Saved reply", "Booking", "Fallback"].includes(
                m.source,
              )),
        ),
    )
  );
}
export default function Backup({
  business,
  restore,
}: {
  business: Business;
  restore: (b: Business) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, business })], {
        type: "application/json",
      }),
    );
    a.download =
      "WhatsAssist-" +
      business.name +
      "-" +
      new Date().toISOString().slice(0, 10) +
      ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function load(file: File) {
    try {
      if (file.size > 5000000) throw Error();
      const data = JSON.parse(await file.text());
      if (data.version !== 1 || !valid(data.business)) throw Error();
      if (
        window.confirm(
          "Replace all records for " +
            business.name +
            " with the backup for " +
            data.business.name +
            "? Export first to keep a copy.",
        )
      )
        restore(data.business);
    } catch {
      window.alert("Choose a valid WhatsAssist backup smaller than 5 MB.");
    }
  }
  return (
    <section className="panel settings-panel backup">
      <h3>Move your business data</h3>
      <p>
        Export {business.name} to a JSON file, then restore it in another
        browser. The file includes customer names, messages and bookings. Keep
        it private.
      </p>
      <div>
        <button className="secondary" onClick={download}>
          Export backup
        </button>{" "}
        <button className="secondary" onClick={() => input.current?.click()}>
          Restore backup
        </button>
      </div>
      <input
        type="file"
        ref={input}
        hidden
        accept=".json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void load(file);
        }}
      />
    </section>
  );
}
