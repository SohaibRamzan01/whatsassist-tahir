from playwright.sync_api import sync_playwright,expect
import sys
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True)
    p=b.new_page(viewport={"width":1440,"height":900})
    p.set_default_timeout(30000)
    pending=[]
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    def api(route):
        if route.request.method=="GET":route.fulfill(json={"configured":True})
        else:pending.append(route)
    url=sys.argv[1]
    live="--live" in sys.argv
    if not live:p.route("**/api/assistant",api)
    p.goto(url,wait_until="networkidle")
    p.get_by_label("New customer").click()
    p.locator("[name=name]").fill("Presentation Buyer")
    p.locator("[name=phone]").fill("0000000000")
    p.locator(".edit-modal .primary").click()
    owner=p.get_by_role("log",name="Owner conversation")
    customer=p.get_by_role("log",name="Customer conversation")
    question="How much is one everyday linen kurta in PKR?"
    p.get_by_label("Customer message",exact=True).fill(question)
    p.get_by_label("Send customer message").click()
    expect(owner.get_by_text(question,exact=True)).to_be_visible()
    expect(customer.get_by_text(question,exact=True)).to_be_visible()
    if not live:
        expect(owner.get_by_role("status")).to_be_visible()
        p.wait_for_timeout(100)
        assert len(pending)==1
        pending.pop().fulfill(json={"answer":"The kurta is 3200 PKR."})
    expect(owner.locator(".message-sender").last).to_have_text("Gemini")
    expect(customer.locator(".message-sender").last).to_have_text("Gemini")
    answer=customer.locator(".message p").last.inner_text()
    assert "3,200" in answer or "3200" in answer,answer
    expect(owner.get_by_text(answer,exact=True)).to_be_visible()
    assert "s" in customer.locator(".message-time").last.inner_text()
    print("Customer message, owner monitoring, real AI" if live else "Customer message, pending indicator and mocked AI", "passed",flush=True)
    # Owner can intervene while the customer panel stays open on desktop.
    p.locator(".takeover").click()
    p.get_by_label("Customer message",exact=True).fill("Can your team help me?")
    p.get_by_label("Send customer message").click()
    expect(owner.get_by_text("Can your team help me?",exact=True)).to_be_visible()
    p.get_by_label("Reply to customer",exact=True).fill("Yes, I am here to help.")
    p.get_by_label("Send reply",exact=True).click()
    expect(customer.get_by_text("Yes, I am here to help.",exact=True)).to_be_visible()
    if not live:assert not pending
    p.locator(".takeover").click()
    if not live:
        p.get_by_label("Customer message",exact=True).fill("What is your delivery policy?")
        p.get_by_label("Send customer message").click()
        expect(owner.get_by_role("status")).to_be_visible()
        p.wait_for_timeout(100)
        p.locator(".takeover").click()
        pending.pop().fulfill(json={"answer":"Stale automated reply"})
        p.wait_for_timeout(250)
        expect(owner.get_by_text("Stale automated reply")).to_have_count(0)
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    p.screenshot(path=".verification/presentation.png")
    assert not errors,errors
    print("Side-by-side human takeover, manual reply and layout passed",flush=True)
    b.close()
