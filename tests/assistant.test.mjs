import test from "node:test";
import assert from "node:assert/strict";
import handler from "../frontend/api/assistant.js";

async function request(body = {}, headers = {}, method = "POST") {
  const res = {
    code: 200,
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    end() {
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
  };
  return handler(
    {
      headers: {
        host: "test.example",
        origin: "https://test.example",
        "content-type": "application/json",
        ...headers,
      },
      body,
      method,
    },
    res,
  );
}
test("Gemini endpoint checks, redaction and provider failures", async (t) => {
  const previous = process.env.GEMINI_API_KEY;
  const original = global.fetch;
  t.after(() => {
    global.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  });
  delete process.env.GEMINI_API_KEY;
  assert.equal((await request()).code, 503);
  assert.deepEqual((await request({}, {}, "GET")).body, { configured: false });
  process.env.GEMINI_API_KEY = "placeholder-test-secret";
  assert.deepEqual((await request({}, {}, "GET")).body, { configured: true });
  assert.equal(
    (await request({ text: "hi" }, { origin: "https://other.example" })).code,
    403,
  );
  assert.equal((await request({})).code, 400);
  global.fetch = async (url, options) => {
    assert.ok(!url.includes("placeholder-test-secret"));
    assert.equal(options.headers["x-goog-api-key"], "placeholder-test-secret");
    assert.ok(!options.body.includes("private-email"));
    return Response.json({
      candidates: [{ content: { parts: [{ text: "test answer" }] } }],
    });
  };
  const r = await request({
    text: "price?",
    email: "private-email",
    history: [{ role: "customer", text: "hello", email: "private-email" }],
  });
  assert.equal(r.body.answer, "test answer");
  global.fetch = async () => new Response("secret error", { status: 401 });
  assert.equal((await request({ text: "price?" })).code, 502);
  global.fetch = async () => {
    throw Error("test");
  };
  assert.equal((await request({ text: "price?" })).code, 502);
  for (let i = 0; i < 10; i++) await request({ text: "price?" });
  assert.equal((await request({ text: "price?" })).code, 429);
});
test("temporary outages retry once on a supported Flash model", async (t) => {
  const old = process.env.GEMINI_API_KEY;
  const original = global.fetch;
  t.after(() => {
    global.fetch = original;
    if (old === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = old;
  });
  process.env.GEMINI_API_KEY = "mock";
  let count = 0;
  global.fetch = async (url) => {
    if (url.includes("?pageSize"))
      return Response.json({
        models: [
          {
            name: "models/gemini-3.1-flash-lite",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      });
    if (++count === 1) return new Response("", { status: 503 });
    return Response.json({
      candidates: [{ content: { parts: [{ text: "recovered" }] } }],
    });
  };
  const r = await request({ text: "hello" }, { "x-real-ip": "demo-2" });
  assert.equal(count, 2);
  assert.deepEqual(r.body, {
    answer: "recovered",
    model: "gemini-3.1-flash-lite",
  });
});

import { context } from "../frontend/src/assistant.ts";
import { initial } from "../frontend/src/data.ts";
test("late catalog and FAQ matches reach Gemini without customer details or excessive payload", () => {
  const [b] = initial();
  b.products = Array.from({ length: 70 }, (_, i) => ({
    ...b.products[0],
    name: "Shirt " + i,
    description: "x".repeat(3000),
  }));
  b.faqs = Array.from({ length: 70 }, (_, i) => ({
    ...b.faqs[0],
    question: "Location " + i,
    answer: "z".repeat(2000),
  }));
  const req = context("Shirt 69 in Location 68?", b, b.chats[0]);
  assert.equal(req.products[0].name, "Shirt 69");
  assert.equal(req.faqs[0].question, "Location 68");
  assert.ok(JSON.stringify(req).length <= 40000);
  assert.ok(!JSON.stringify(req).includes(b.chats[0].phone));
});

test("the latest question can switch from Roman Urdu to Urdu script", async (t) => {
  const previous = process.env.GEMINI_API_KEY;
  const original = global.fetch;
  t.after(() => {
    global.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  });
  process.env.GEMINI_API_KEY = "mock";
  let calls = 0;
  global.fetch = async (url, options) => {
    const prompt = JSON.parse(options.body).systemInstruction.parts[0].text;
    assert.match(prompt, /Urdu script/);
    const text = ++calls === 1 ? "Qeemat 1800 hai" : "قیمت 1800 روپے ہے۔";
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  };
  const result = await request(
    {
      text: "قیمت کیا ہے؟ اردو میں جواب دیں۔",
      history: [{ role: "customer", text: "Roman Urdu mein jawab dein" }],
    },
    { "x-real-ip": "language-test" },
  );
  assert.equal(calls, 2);
  assert.equal(result.body.answer, "قیمت 1800 روپے ہے۔");
});
