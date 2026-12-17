const {test}=require('node:test');
const assert=require('node:assert/strict');
const t=require('../history-insights.js');
test('rolling local calendar ranges include today and cross years',()=>{
 assert.deepEqual(t.range('7',new Date(2026,0,2,22)),{from:'2025-12-27',to:'2026-01-02'});
 assert.deepEqual(t.range('30',new Date(2026,2,3,1)),{from:'2026-02-02',to:'2026-03-03'});
});
test('filters source and inclusive valid dates without deleting legacy rows',()=>{
 const rows=[{type:'gps',date:'2026-02-01'},{type:'time',date:'2026-02-02'},{type:'manual',date:'2026-02-03'},{type:'gps',date:'2026-02-31'}];
 assert.deepEqual(t.select(rows,{from:'2026-02-01',to:'2026-02-02'}),rows.slice(0,2));
 assert.deepEqual(t.select(rows,{source:'manual'}),[rows[2]]);
 assert.deepEqual(t.select(rows,{}),rows);
 assert.equal(t.validDate('2024-02-29'),true);
 assert.equal(t.validDate('2026-02-29'),false);
});
test('archive totals do not mutate rows and preserve zero-distance time-only trips',()=>{
 assert.deepEqual(t.summary([{minutes:15,km:3,maxSpeed:23},{minutes:25,km:0,maxSpeed:0}]),{count:2,km:3,minutes:40,maxSpeed:23,longest:3});
});
