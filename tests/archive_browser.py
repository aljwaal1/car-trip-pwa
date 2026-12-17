from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os
root=Path(__file__).resolve().parent.parent
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=root));Thread(target=s.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{s.server_port}/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 for w in [320,390]:
   d='trip'
   c=b.new_context(viewport={'width':w,'height':840},is_mobile=True,has_touch=True)
   page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   url=base
   page.add_init_script("""if(!localStorage.getItem('carTripPwa.v4'))localStorage.setItem('carTripPwa.v4',JSON.stringify({updatedAt:1,trips:[
   {id:1,date:'2026-02-01',time:'01:00',minutes:12,km:10,type:'gps',notes:'رحلة أولى'},
   {id:2,date:'2026-02-02',time:'01:00',minutes:20,km:0,type:'time',notes:'رحلة ثانية'},
   {id:3,date:'2026-03-02',time:'01:00',minutes:30,km:40,type:'manual',notes:'خارج المدة'}]}))""")
   page.goto(url)
   for i in range(75):
    if page.evaluate('() => Boolean(navigator.serviceWorker.controller)'):break
    page.wait_for_timeout(100)
   else:raise Exception('No offline worker '+d)
   page.locator('[data-tab=history]').click()
   expect(page.locator('.historyItem')).to_have_count(3)
   page.locator('#historyPeriod').select_option('custom')
   page.locator('#historyFrom').fill('2026-02-01')
   page.locator('#historyTo').fill('2026-02-02')
   expect(page.locator('.historyItem')).to_have_count(2)
   expect(page.locator('#historyMinutes')).to_have_text('32')
   page.locator('#historySource').select_option('time')
   expect(page.locator('.historyItem')).to_have_count(1)
   expect(page.locator('.historyItem')).to_contain_text('وقت فقط')
   with page.expect_download() as dl: page.locator('#exportCsv').click()
   csv=Path(dl.value.path()).read_text(encoding='utf-8-sig')
   assert 'رحلة ثانية' in csv and 'رحلة أولى' not in csv and 'خارج المدة' not in csv
   page.locator('#historyFrom').fill('2026-02-03')
   expect(page.locator('#exportCsv')).to_be_disabled()
   c.set_offline(True);page.reload()
   page.locator('[data-tab=history]').click()
   expect(page.locator('.historyItem')).to_have_count(3)
   assert not errors,errors
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(w,d)
   print('PASS',d,w,flush=True);c.close()
 b.close()
