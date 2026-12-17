from playwright.sync_api import sync_playwright,expect
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True)
 p=b.new_page(viewport={"width":1366,"height":900})
 p.set_default_timeout(30000)
 errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)))
 live="--live" in sys.argv
 if not live:
  p.route("**/api/assistant",lambda r:r.fulfill(json={"configured":True}) if r.request.method=="GET" else r.fulfill(json={"answer":"The kurta is 3200 PKR."}))
 p.goto(sys.argv[1],wait_until="networkidle")
 p.locator(".chat-row").filter(has_text="Ayesha Khan").click()
 def send(text):
  p.get_by_label("Customer message",exact=True).fill(text)
  p.get_by_label("Send customer message",exact=True).click()
 with p.expect_response(lambda r:r.url.endswith("/api/assistant") and r.request.method=="POST") as response:send("How much is the everyday linen kurta?")
 data=response.value.json()
 assert response.value.ok,data
 expect(p.get_by_role("log").get_by_text(data["answer"],exact=True)).to_be_visible()
 expect(p.locator(".message-sender").last).to_have_text("Gemini")
 print("Existing chat directly receives AI:",ascii(data["answer"]),flush=True)
 p.get_by_role("button",name="Book a visit",exact=True).click()
 p.get_by_role("button",name="Confirm",exact=True).click()
 expect(p.get_by_role("log").get_by_text("You’re booked for tomorrow at 11:00 AM! We look forward to welcoming you.",exact=True)).to_be_visible()
 p.locator(".owner-controls summary").click()
 p.get_by_label("Reply to customer",exact=True).fill("Owner is here")
 p.get_by_label("Send reply",exact=True).click()
 expect(p.get_by_role("button",name="Resume AI replies",exact=True)).to_be_visible()
 send("A manual message")
 expect(p.locator(".message p").last).to_have_text("A manual message")
 p.get_by_role("button",name="Resume AI replies",exact=True).click()
 for width in [1366,820,390,320]:
  p.set_viewport_size({"width":width,"height":844})
  if width<761:
   p.get_by_label("Back to conversations").click()
   p.locator(".chat-row").filter(has_text="Hamza Ahmed").click()
  expect(p.get_by_label("Customer message",exact=True)).to_be_visible()
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 print("Direct chat, booking, owner takeover and four viewport widths passed",flush=True)
 p.screenshot(path=".verification/direct-chat.png")
 assert not errors,errors
 b.close()
