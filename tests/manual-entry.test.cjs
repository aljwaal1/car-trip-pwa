const {test}=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),vm=require('node:vm');
let html=readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('function manualValues('),html.indexOf('function updateManualEstimate('));
const read=(fields)=>vm.runInNewContext(code+'; manualValues(fields,today)',{fields,today:'2026-12-19',TripHistory:require('../history-insights.js')});
test('backdated manual trip computes the duration-based average without inventing a top speed',()=>{
 let rec=read({date:'2026-12-17',minutes:'30',km:'20',max:''});
 assert.equal(rec.date,'2026-12-17');assert.equal(rec.avg,40);assert.equal(rec.max,0);
});
test('manual travel requires valid ranges, disallows future dates and low maximums',()=>{
 for(const patch of [{date:'2026-12-20'},{date:'2026-02-30'},{km:''},{km:'-2'},{minutes:'0'},{max:'39'},{km:'10000'}]){
  assert.ok(read({date:'2026-12-17',minutes:'30',km:'20',max:'',...patch}).error,JSON.stringify(patch));
 }
});
