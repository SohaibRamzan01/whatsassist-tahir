from playwright.sync_api import sync_playwright
import re,sys
sys.stdout.reconfigure(encoding='utf-8')
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True)
    p=b.new_page()
    p.set_default_timeout(30000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto("https://whatsassist-tahir.vercel.app",wait_until="networkidle")
    p.get_by_label("New customer").click()
    p.locator('[name=name]').fill('Test Buyer')
    p.locator('[name=phone]').fill('0000000000')
    p.locator('.edit-modal .primary').click()
    def ask(text,pattern):
        with p.expect_response(lambda r:r.url.endswith('/api/assistant') and r.request.method=='POST') as result:
            p.locator('.customer-composer input').fill(text)
            p.locator('.customer-composer button').click()
        r=result.value
        data=r.json()
        print(r.status,data,flush=True)
        assert r.ok
        p.locator('.message-area .message p').filter(has_text=data['answer'][:25]).last.wait_for()
        assert p.locator('.message-area .message-sender').last.inner_text().strip()=='Gemini'
        assert re.search(pattern,data['answer'],re.I),pattern
    ask("What's the price of two everyday linen kurtas before delivery in PKR? Please give the total in digits.",r"6,?400")
    ask("Lahore mein delivery ki fees kitni hai? Roman Urdu mein jawab dein.",'200')
    ask("کاٹن دوپٹے کی قیمت کیا ہے؟ اردو میں جواب دیں۔",r'[\u0600-\u06ff]')
    assert not errors,errors
    print('Live multilingual assistant passed')
    b.close()
