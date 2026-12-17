from playwright.sync_api import sync_playwright
import sys,json
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True)
    p=b.new_page()
    p.set_default_timeout(7000)
    p.route("**/api/assistant",lambda r:r.fulfill(json={"configured":False}))
    p.goto(sys.argv[1],wait_until="networkidle",timeout=30000)
    L=p.locator
    def nav(page):L('.nav-item').filter(has_text=page).click()
    def submit(**fields):
        for k,v in fields.items():L('.edit-modal [name='+k+']').fill(v)
        L('.edit-modal .primary').click()
    reports=[]
    def check(result,label):
        print(label, result,flush=True)
        if not result: reports.append(label)
    nav('Customers')
    L('.search input').fill("Hamza")
    L('.customer-line').first.click()
    check(L('.chat-row').count()==7,"Inbox reset after directory search")
    nav('Products')
    L('.section-title .primary').click()
    submit(name='  ',stock='1',price='20',description='Test')
    check(L('.edit-modal').is_visible(),"Reject blank product")
    p.keyboard.press('Escape')
    nav('Appointments')
    L('.section-title .primary').click()
    submit(name='Test',service='Test',date='2020-01-03',time='12:00')
    check(L('.edit-modal').is_visible(),"Reject past booking")
    p.keyboard.press('Escape')
    nav('Inbox')
    L('.top-actions button').click()
    p.get_by_text('Book a visit',exact=True).click()
    pass
    L('.takeover').click()
    L('.top-actions button').click()
    check(not L('.suggestions button').filter(has_text='Confirm').is_visible(),"No confirmation while paused")
    pass
    L('.takeover').click()
    nav('Settings')
    L('[name=name]').fill('Test store')
    L('.settings-panel .primary').click()
    L('.top-actions button').click()
    L('.customer-composer input').fill('hello')
    L('.customer-composer button').click()
    check('Test store' in L('.message-area .message p').last.inner_text(),"Greeting after rename")
    pass
    nav("Assistant")
    L('[name=greeting]').fill("Custom greeting")
    L(".settings-panel .primary").click()
    nav("Settings")
    L('[name=name]').fill("Second shop")
    L(".settings-panel .primary").click()
    nav("Assistant")
    check(L('[name=greeting]').input_value()=="Custom greeting","Keep custom greeting on rename")
    nav("Settings")
    with p.expect_download() as download:
        p.get_by_text("Export backup").click()
    data=json.loads(download.value.path().read_text(encoding="utf8"))
    data['business']['chats'][0]['messages'][0]['source']={"invalid":True}
    dialogs=[]
    def observe(d):
        dialogs.append(d.type)
        d.dismiss()
    p.on('dialog',observe)
    L('input[type=file]').set_input_files({"name":"broken.json","mimeType":"application/json","buffer":json.dumps(data).encode()})
    p.wait_for_timeout(350)
    check(dialogs==["alert"],"Reject malformed backup before replacing data")
    b.close()
    assert not reports,reports
