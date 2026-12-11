const { webkit }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN || undefined});
try {
 for(const width of [320,390]) {
 const p=await browser.newPage({viewport:{width,height:680},isMobile:true,hasTouch:true});
 p.on('dialog',d=>d.accept());
 await p.addInitScript(()=>{navigator.geolocation.watchPosition=(ok)=>{window.fix=ok;return 1};navigator.geolocation.clearWatch=()=>{};});
 await p.addInitScript(()=>{if(!localStorage.getItem('trip.test.seed')){
 localStorage.setItem('trip.test.seed','1');
 localStorage.setItem('carTripPwa.v4',JSON.stringify({updatedAt:1,trips:[{id:15,date:'2026-01-01',time:'13:05',minutes:8,km:2,type:'manual',notes:'رحلتي القديمة'}]}));
 }});
 await p.goto('http://127.0.0.1:8763/');
 await p.locator('#startBtn').click();
 await p.waitForTimeout(3300);
 const fix=(lat,accuracy,offset=0)=>p.evaluate(([lat,accuracy,offset])=>window.fix({timestamp:Date.now()+offset,coords:{latitude:lat,longitude:35,accuracy,speed:null}}),[lat,accuracy,offset]);
 await fix(31,8);await p.waitForTimeout(1200);await fix(31.0001,8);await p.waitForTimeout(1200);await fix(31.0003,8);
 assert.equal(await p.locator('#distance').textContent(),'0.02');
 await fix(31.05,100);
 await fix(31.0006,8);await p.waitForTimeout(300);await fix(31.000601,8);await p.waitForTimeout(300);await fix(31.000602,8);
 assert.equal(await p.locator('#distance').textContent(),'0.02','weak fix and GPS jitter must not add distance');
 await p.waitForTimeout(200);
 await p.reload();
 await p.waitForTimeout(500);
 assert.equal(await p.locator('#distance').textContent(),'0.02','unfinished distance restored after reload');
 assert.equal(await p.locator('#pauseBtn').textContent(),'متابعة','recovery must require manual restart');
 await p.locator('#finishBtn').click();
 await p.waitForFunction(()=>document.querySelectorAll('#historyList .historyItem').length===2);
 assert.equal(await p.locator('#historyList .historyItem').count(),2);
 await p.reload();
 await p.locator('[data-tab=history]').click();
 await p.waitForFunction(()=>document.querySelectorAll('#historyList .historyItem').length===2);
 assert.equal(await p.locator('#historyList .historyItem').count(),2);
 await p.locator('[data-tab=manual]').click();await p.locator('#manualMinutes').fill('12');await p.locator('#manualKm').fill('3');
 await p.waitForFunction(()=>document.querySelectorAll('#historyList .historyItem').length===2);
 await p.locator('#saveManual').click();await p.waitForFunction(()=>document.querySelectorAll('#historyList .historyItem').length===3);assert.equal(await p.locator('#historyList .historyItem').count(),3);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 assert.equal(await p.getByText('رحلتي القديمة',{exact:false}).count(),1);
 console.log('Trip recovery, weak GPS/jitter, old archive, manual entry, layout '+width+'px: PASS');
 await p.close();
 }
} finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
