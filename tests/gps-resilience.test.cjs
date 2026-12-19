'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function gps(){'),html.indexOf('function setWakeStatus'));
const distance=html.slice(html.indexOf('function dist('),html.indexOf('function avgSpeed('));
function boot(){
 let next=0,last;
 const nav={geolocation:{watchPosition(ok,error){last={ok,error};return ++next;},clearWatch(){}}};
 const gpsStatus={};
 const ctx=vm.createContext({navigator:nav,Date:{now:()=>ctx.clock},clock:0,update(){},toast(){},$:()=>gpsStatus});
 vm.runInContext(`const MAX_FIX_AGE=12000,GPS_MAX_KMH=260,state={settings:{idleSpeed:3}};
 let running=true,paused=false,watchEpoch=0,watchId=null,gpsStableFixes=0,gpsWarmupUntil=0,
 lastPoint=null,lastFixTime=0,currentSpeedKmh=0,lastAccuracy=null,hasGpsFix=false,distanceM=0,movingMs=0,maxSpeedKmh=0,speedSum=0,speedCount=0;
 function storeDraft(){} function gpsQuality(accuracy){return{ok:accuracy<=80,text:'good'}};
 `+distance+source+';gps();',ctx);
 const call=s=>vm.runInContext(s,ctx);
 function fix(t,lng,accuracy=5,speed=null,watch=last){ctx.clock=t;watch.ok({timestamp:t,coords:{latitude:0,longitude:lng,accuracy,speed}});}
 return {call,fix,watch:()=>last,gpsStatus};
}
const settle=r=>{r.fix(1000,0);r.fix(2000,.00015);r.fix(3000,.00030);};
test('one positional spike does not reset the accepted anchor or inflate distance and top speed',()=>{
 const r=boot();settle(r);
 const before=r.call('distanceM');
 r.fix(4000,.2);assert.equal(r.call('distanceM'),before);
 r.fix(5000,.00060);
 assert.ok(r.call('distanceM')>before+30);
 assert.ok(r.call('distanceM')<before+40);
 assert.ok(r.call('maxSpeedKmh')<80);
});
test('a consistent new cluster reanchors without counting a coordinate jump',()=>{
 const r=boot();settle(r);const before=r.call('distanceM');
 r.fix(4000,.2);r.fix(5000,.20015);
 assert.equal(r.call('distanceM'),before);
 r.fix(6000,.20030);
 assert.ok(r.call('distanceM')>=before+15);
 assert.ok(r.call('distanceM')<before+20);
});
test('paused watcher callbacks and long signal gaps do not add distance',()=>{
 const r=boot();settle(r);const before=r.call('distanceM');
 const old=r.watch();r.call('paused=true;stopGps();lastPoint=null;lastFixTime=0;gpsStableFixes=0;');
 r.fix(4000,.00045,5,null,old);
 r.call('paused=false;gps()');r.fix(18000,.2);r.fix(19000,.20015);
 assert.equal(r.call('distanceM'),before);
 r.fix(20000,.20030);assert.ok(r.call('distanceM')<before+20);
});
