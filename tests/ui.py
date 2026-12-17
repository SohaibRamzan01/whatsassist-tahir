from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5173'
out=Path(__file__).resolve().parents[1]/'.verification'/'ui'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True)
 p=b.new_page(viewport=dict(width=1366,height=800))
 p.set_default_timeout(5000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on("dialog",lambda d:d.accept())
 # Exercise the offline rules without billing Gemini. Live API checks are separate.
 p.route("**/api/assistant",lambda r:r.fulfill(json={"configured":False}))
 p.goto(url,wait_until="networkidle",timeout=30000)
 L=p.locator
 def click(t):p.get_by_text(t,exact=True).first.click()
 def nav(t):
  if L('.menu').is_visible(): L('.menu').click()
  L('.nav-item').filter(has_text=t).click()
  assert L('h1').inner_text()==t
 def snap(n):
  p.evaluate("document.fonts.ready")
  p.wait_for_timeout(600)
  p.screenshot(path=out/(n+'.png'))
 def msg(t):
  p.get_by_label('Customer message',exact=True).fill(t)
  L('.customer-composer button').click()
 def last():return L('.message-area .message p').last.inner_text()
 def close():pass
 L('.chat-row').first.wait_for(timeout=25000)
 snap('inbox')
 L('.search input').fill('Hamza')
 assert L('.chat-row').count()==1
 L('.search input').fill('')
 L('.filters button').nth(1).click()
 assert L('.chat-row').count()==2
 L('.filters button').first.click()
 click('Open inbox')
 msg('How much is the kurta?')
 assert '3,200' in last()
 click('Book a visit')
 msg('confirm')
 assert 'booked' in last()
 close()
 click('Take over')
 click('Open inbox')
 msg('manual test')
 assert last()=='manual test'
 close()
 L('.owner-controls summary').click()
 L('.owner-controls .composer input').fill('Personal reply')
 L('.owner-controls .composer button').click()
 click('Return to assistant')
 L('.resolve').click()
 assert L('[aria-label="Reopen conversation"]').is_visible()
 L('.resolve').click()
 nav('Appointments')
 assert L('.record').count()==1
 print('Inbox, takeover, resolve and booking passed')
 for page,values in [('Products',dict(name='Test bag',price='900',stock='8',description='Demo bag')),('Knowledge base',dict(question='Pickup address?',answer='Shop 31')),('Appointments',dict(name='Test',service='Salon',date='2030-05-10',time='12:30'))]:
  nav(page)
  count=L('.record').count()
  L('.section-title .primary').click()
  for key,val in values.items():L('[name='+key+']').fill(val)
  L('.edit-modal .primary').click()
  assert L('.record').count()==count+1
  L('.record').last.locator('button').first.click()
  if page=='Products':L('[name=price]').fill('1234')
  L('.edit-modal .primary').click()
  if page!='Appointments':
   click('Open inbox')
   msg('Test bag' if page=='Products' else 'Pickup address?')
   assert ('1,234' if page=='Products' else 'Shop 31') in last(),last()
   close()
   nav(page)
  L('.record').last.locator('.danger').click()
  assert L('.record').count()==count
  print(page,'CRUD passed')
 nav('Assistant')
 L('[role=switch]').click()
 click('Open inbox')
 msg('paused')
 assert last()=='paused'
 close()
 nav('Assistant')
 L('[role=switch]').click()
 nav('Settings')
 L('[name=name]').fill('Demo Shop')
 click('Save changes')
 p.reload(wait_until='networkidle',timeout=20000)
 assert 'Demo Shop' in L('.business-switch strong').inner_text()
 L('select').select_option('1')
 nav('Appointments')
 assert L('.record').count()==0
 print('Settings, pause, reload and business separation passed')
 p.evaluate('localStorage.clear()')
 p.reload(wait_until='networkidle',timeout=20000)
 for width in [1366,820,390,320]:
  p.set_viewport_size(dict(width=width,height=844))
  if width==390:
   nav('Inbox')
   snap('mobile')
   L('.chat-row').first.click()
   click('Open inbox')
   msg('Do you deliver?')
   assert 'Pakistan' in last()
   snap('chat')
   close()
   L('.back').click()
  for name in ['Overview','Customers','Appointments','Products','Knowledge base','Settings','Assistant','Inbox']:
   nav(name)
   overflow=p.evaluate("""[...document.querySelectorAll('main,.content-page,.thread-header,.section-title,.topbar,.conversations,.customer-line,.panel,.record,.sidebar,.filters,.page-title')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.scrollWidth-e.clientWidth])""")
   assert not overflow,(width,name,overflow)
   if width==1366 and name=='Overview':snap('overview')
   if width==390 and name=='Overview':snap('overview-mobile')
  print(width,'navigation passed')
 assert not errors,errors
 b.close()
