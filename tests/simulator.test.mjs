import test from "node:test";
import assert from "node:assert/strict";
import { initial, reply } from "../frontend/src/data.ts";

test("edits are reflected in replies only in the selected business", () => {
  const [shop, studio] = initial();
  shop.products[0].price = "4250";
  assert.match(
    reply("How much is the kurta?", shop, shop.chats[0]).text,
    /4,?250/,
  );
  assert.doesNotMatch(
    reply("How much is the kurta?", studio, studio.chats[0]).text,
    /4,?250/,
  );
  shop.faqs[0].answer = "Delivery within 24 hours";
  assert.equal(
    reply(shop.faqs[0].question, shop, shop.chats[0]).text,
    shop.faqs[0].answer,
  );
});
test("a visit requires confirmation and can be declined", () => {
  const [shop] = initial();
  const chat = shop.chats[0];
  const offer = reply("book a visit", shop, chat);
  assert.ok(offer.pending && !offer.book);
  assert.ok(!reply("confirm", shop, chat).book);
  const pending = { ...chat, pending: offer.pending };
  assert.equal(reply("cancel", shop, pending).pending, false);
  assert.ok(reply("confirm", shop, pending).book);
});
test("negated confirmations cannot book a visit", () => {
  const [shop] = initial();
  assert.ok(
    !reply("do not confirm", shop, { ...shop.chats[0], pending: true }).book,
  );
});
test("a sold-out item is identified", () => {
  const [shop] = initial();
  shop.products[0].stock = "0";
  assert.match(
    reply("kurta", shop, shop.chats[0]).text,
    /out of stock|sold out|unavailable/i,
  );
});
test("the same slot cannot be confirmed twice", () => {
  const [shop] = initial();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  shop.appointments.push({
    id: "1",
    name: "Buyer",
    service: "Visit",
    date: tomorrow.toLocaleDateString("en-CA"),
    time: "11:00",
  });
  assert.ok(!reply("confirm", shop, { ...shop.chats[0], pending: true }).book);
});
test("cancellation and informational requests don't start a booking", () => {
  const [shop] = initial();
  for (const text of [
    "cancel my appointment",
    "do not book a visit",
    "what are your appointment policies?",
  ]) {
    const r = reply(text, shop, shop.chats[0]);
    assert.ok(!r.book && !r.pending);
  }
});

test("expired offers and unrecognized confirmations never create a visit", () => {
  const [shop] = initial();
  const pending = { ...shop.chats[0], pending: true, visitDate: "2020-01-01" };
  const expired = reply("confirm", shop, pending);
  assert.ok(!expired.book && !expired.pending);
  const current = { ...pending, visitDate: undefined };
  const unclear = reply("maybe", shop, current);
  assert.ok(!unclear.book && unclear.pending);
});
test("short product names and empty catalogs give useful saved replies", () => {
  const [shop] = initial();
  shop.products = [{ ...shop.products[0], name: "Cap" }];
  assert.match(reply("Cap", shop, shop.chats[0]).text, /3,?200/);
  shop.products = [];
  assert.match(reply("show me products", shop, shop.chats[0]).text, /No items/);
});
