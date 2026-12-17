from playwright.sync_api import sync_playwright
import re
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True)
    p=b.new_page(viewport={"width":390,"height":844})
    p.set_default_timeout(30000)
    p.goto('https://whatsassist-tahir.vercel.app',wait_until='networkidle')
    p.get_by_label('Open navigation').click()
    p.locator('.nav-item').filter(has_text='Products').click()
    p.locator('.record').first.locator('button').first.click()
    p.locator('[name=price]').fill('4123')
    p.locator('[name=stock]').fill('0')
    p.locator('.edit-modal .primary').click()
    p.get_by_text('Open inbox',exact=True).click()
    with p.expect_response(lambda r:r.url.endswith('/api/assistant') and r.request.method=='POST') as result:
        p.locator('.customer-composer input').fill('What is the updated price of the everyday linen kurta? Do you have it in stock? Reply in English with digits.')
        p.locator('.customer-composer button').click()
    data=result.value.json()
    print(result.value.status,ascii(data))
    assert result.value.ok and re.search('4,?123',data['answer'])
    assert re.search('out of stock|sold out|unavailable|not (currently )?(available|in stock)|no stock|none left',data['answer'],re.I)
    p.locator('.message-area .message-sender').filter(has_text='Gemini').wait_for()
    print('Mobile live Gemini updated inventory passed')
    b.close()
