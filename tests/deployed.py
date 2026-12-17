from playwright.sync_api import sync_playwright
from sys import argv
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    p=browser.new_page()
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    url=argv[1]
    p.goto(url,wait_until='networkidle',timeout=45000)
    status=p.request.get(url+'/api/assistant')
    assert status.ok and 'configured' in status.json(),status.status
    p.get_by_label("New customer").click()
    p.locator('[name=name]').fill('Demo Customer')
    p.locator('[name=phone]').fill('0000000000')
    p.locator('.edit-modal .primary').click()
    def send(text):
        p.locator('.sim-form input').fill(text)
        p.locator('.sim-form button').click()
    def check(text):
        p.locator('.sim-messages .message').filter(has_text=text).last.wait_for()
    send('Book a visit')
    p.get_by_role('button',name='Confirm',exact=True).click()
    check('booked for tomorrow')
    print('API status, new customer and booking passed')
    p.get_by_label('Close simulator').click()
    p.locator('.nav-item').filter(has_text='Settings').click()
    with p.expect_download() as download:
        p.get_by_text('Export backup').click()
    file=download.value.path()
    p.locator('[name=name]').fill('Temporary Demo')
    p.get_by_text('Save changes').click()
    p.on("dialog",lambda dialog:dialog.accept())
    p.locator('input[type=file]').set_input_files(file)
    p.locator('.chat-row').first.wait_for()
    assert p.locator('.business-switch strong').inner_text()=='Almirah Boutique'
    assert 'Demo Customer' in p.locator('.chat-row').first.inner_text()
    print('Business backup and restore passed')
    def fake(route):
        if route.request.method=='GET':route.fulfill(json={'configured':True})
        elif route.request.post_data_json['text']=='error':route.fulfill(status=502,json={})
        else:route.fulfill(json={'answer':'Mock Gemini answer'})
    p.route('**/api/assistant',fake)
    p.reload(wait_until='networkidle')
    p.get_by_text('Test chat',exact=True).click()
    send('Price of kurta?')
    check('Mock Gemini answer')
    send('error')
    check('Thanks for reaching out')
    assert not errors,errors
    print('Mocked provider success and outage passed')
    browser.close()
