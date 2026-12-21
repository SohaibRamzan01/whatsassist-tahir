// Netlify entry for the same assistant handler Vercel runs (frontend/api/assistant.js).
// It turns the web Request into the small req/res shape that handler expects.
import handler from "../../api/assistant.js";

export default async (request, context) => {
  const url = new URL(request.url);
  const headers = Object.fromEntries(request.headers);
  headers.host = headers["x-forwarded-host"] || headers.host || url.host;
  headers["x-real-ip"] = context.ip || headers["x-nf-client-connection-ip"] || "";

  let body;
  if (request.method === "POST") {
    const raw = await request.text();
    if (raw.length > 80000) return new Response(null, { status: 413 });
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        return new Response(null, { status: 400 });
      }
    }
  }

  return new Promise((resolve) => {
    let status = 200;
    const out = new Headers();
    const res = {
      setHeader(name, value) {
        out.set(name, String(value));
        return res;
      },
      status(code) {
        status = code;
        return res;
      },
      json(value) {
        out.set("Content-Type", "application/json");
        resolve(new Response(JSON.stringify(value), { status, headers: out }));
        return res;
      },
      end(value) {
        resolve(new Response(value ?? null, { status, headers: out }));
        return res;
      },
    };
    const req = { method: request.method, headers, body, socket: {} };
    Promise.resolve(handler(req, res)).then(
      () => resolve(new Response(null, { status: 204, headers: out })),
      () => resolve(new Response(null, { status: 500, headers: out })),
    );
  });
};

export const config = { path: "/api/assistant" };
