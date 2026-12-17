import type { Business, Chat } from "./data";

// Fit relevant records inside the endpoint's 40,000-character request limit.
function relevant<T extends object>(
  rows: T[],
  label: (row: T) => string,
  query: string,
) {
  const words = new Set(
    query
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean),
  );
  const score = (row: T) => {
    const name = label(row).trim().toLowerCase();
    if (name && query.toLowerCase().includes(name)) return 1000 + name.length;
    return name.split(/[^\p{L}\p{N}]+/u).filter((word) => words.has(word))
      .length;
  };
  let remaining = 14500;
  const result: T[] = [];
  for (const { row } of rows
    .map((row) => ({ row, rank: score(row) }))
    .sort((a, b) => b.rank - a.rank)) {
    const size = JSON.stringify(row).length + 1;
    if (size > remaining) continue;
    remaining -= size;
    result.push(row);
    if (result.length === 40) break;
  }
  return result;
}
export function context(text: string, b: Business, c: Chat) {
  const history = c.messages
    .slice(-6)
    .map(({ role, text }) => ({ role, text: text.slice(0, 400) }));
  const products = b.products.map(({ name, price, stock, description }) => ({
    name: name.slice(0, 400),
    price,
    stock,
    description: description.slice(0, 400),
  }));
  const faqs = b.faqs.map(({ question, answer }) => ({
    question: question.slice(0, 400),
    answer: answer.slice(0, 400),
  }));
  return {
    text,
    name: b.name.slice(0, 100),
    hours: b.hours.slice(0, 400),
    history,
    products: relevant(products, (p) => p.name, text),
    faqs: relevant(faqs, (q) => q.question, text),
  };
}

export async function askGemini(text: string, b: Business, c: Chat) {
  const response = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(23000),
    body: JSON.stringify(context(text, b, c)),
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
