"""Offline phone UI test with deterministic fake location and screen-lock APIs."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from os import environ
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=root.parent))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/{root.name}/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
    for width in (320,390):
        context=browser.new_context(viewport={'width':width,'height':840},is_mobile=True,has_touch=True)
        context.add_init_script("""
          const requests=[],active=new Map(),realNow=Date.now;
          let released=0,watchSequence=0,offset=0;
          Date.now=()=>realNow()+offset;
          Object.defineProperty(navigator,'wakeLock',{value:{request(){return new Promise(resolve=>requests.push(resolve))}}});
          Object.defineProperty(navigator,'geolocation',{value:{
            watchPosition(success){const id=++watchSequence;active.set(id,success);return id},
            clearWatch(id){active.delete(id)}
          }});
          window.tripHarness={
            requests:()=>requests.length, active:()=>active.size,released:()=>released,
            releaseRequest(){
              const lock=new EventTarget();
              lock.release=async()=>{released++;lock.dispatchEvent(new Event('release'))};
              requests.shift()(lock);
            },
            hidePage(){window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))},
            showPage(){window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))},
            fix(lat,accuracy,ms){
              offset+=ms;
              for(const accept of active.values())accept({timestamp:Date.now(),coords:{latitude:lat,longitude:0,accuracy,speed:null}});
            }
          };
        """)
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('dialog',lambda dialog:dialog.accept())
        page.goto(base)
        page.wait_for_function('!!navigator.serviceWorker.controller')
        context.set_offline(True)
        page.reload()
        page.locator('#startBtn').click()
        page.wait_for_function('tripHarness.requests()===1 && tripHarness.active()===1')
        page.locator('#pauseBtn').click()
        page.evaluate('tripHarness.releaseRequest()')
        page.wait_for_function('tripHarness.released()===1',timeout=2500)
        assert page.evaluate('tripHarness.active()')==0
        expect(page.locator('#screenLockStatus')).not_to_contain_text('مفعّل أثناء الرحلة')
        page.locator('#pauseBtn').click()
        page.wait_for_function('tripHarness.requests()===1 && tripHarness.active()===1')
        page.evaluate('tripHarness.releaseRequest()')
        expect(page.locator('#screenLockStatus')).to_contain_text('مفعّل أثناء الرحلة')
        expect(page.locator('#toastAnnouncement')).to_contain_text('تم تفعيل إبقاء الشاشة')
        page.evaluate('tripHarness.hidePage();tripHarness.showPage()')
        expect(page.locator('#pauseBtn')).to_have_text('متابعة')
        page.wait_for_function('tripHarness.released()===2 && tripHarness.active()===0')
        before=page.locator('#timer').inner_text()
        page.wait_for_timeout(1100)
        assert page.locator('#timer').inner_text()==before
        expect(page.locator('#draftStatus')).to_contain_text('توقف القياس')
        page.reload()
        expect(page.locator('#pauseBtn')).to_have_text('متابعة')
        assert page.evaluate('tripHarness.active()')==0
        expect(page.locator('#draftStatus')).to_contain_text('استُعيدت الرحلة')
        page.locator('#finishBtn').click()
        expect(page.locator('#historyList .historyItem')).to_have_count(1)
        expect(page.locator('#historyList .historyItem')).to_contain_text('وقت فقط')
        page.locator('[data-tab=home]').click()
        page.locator('#startBtn').click()
        page.evaluate('tripHarness.fix(0,8,3100);tripHarness.fix(.0001,8,1000);tripHarness.fix(.0003,8,1000)')
        expect(page.locator('#distance')).to_have_text('0.02')
        page.evaluate('tripHarness.fix(0.5,100,1000)')
        expect(page.locator('#distance')).to_have_text('0.02')
        page.reload()
        expect(page.locator('#pauseBtn')).to_have_text('متابعة')
        expect(page.locator('#distance')).to_have_text('0.02')
        page.locator('#finishBtn').click()
        expect(page.locator('#historyList .historyItem')).to_have_count(2)
        expect(page.locator('#historyList .historyItem').first).to_contain_text('GPS')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert errors==[],errors
        print(f'PASS {width}px: late lock released, background gap paused, draft recovered, time-only and usable GPS trips saved separately')
        context.close()
    browser.close()
server.shutdown()
