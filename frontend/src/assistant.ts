import type { Business, Chat } from "./data";

export async function askGemini(text: string, b: Business, c: Chat) {
  const response = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(23000),
    body: JSON.stringify({
      text,
      name: b.name,
      hours: b.hours,
      products: b.products.slice(0, 40),
      faqs: b.faqs.slice(0, 40),
      history: c.messages.slice(-6).map(({ role, text }) => ({ role, text })),
    }),
  });
  if (!response.ok) {
    const { status } = await response.json().catch(() => ({}));
    if (response.status === 429) throw Error("Request limit reached");
    if ([400, 401, 403].includes(status))
      throw Error("Gemini rejected the request");
    throw Error("Gemini unavailable");
  }
  const result = await response.json();
  if (typeof result.answer !== "string" || !result.answer.trim())
    throw Error("Empty reply");
  return result.answer as string;
}
