const {test}=require('node:test'),a=require('node:assert/strict');
const M=require('../trip-insights.js');
test('fuel estimate uses liters per 100km without rounding before computing cost',()=>{a.deepEqual(M.cost(310,6.5,1.2),{liters:20.15,cost:24.18});a.equal(M.cost(10,NaN,2),null);a.equal(M.cost(10,5,0),null);a.equal(M.cost(-1,5,2),null)});
test('Excel-friendly UTF-8 CSV retains numbers and defuses formula-like notes',()=>a.equal(M.toCsv([['تاريخ','مسافة','ملاحظات'],['2026-12-17',12.5,' =SUM(1,2)']]),'\uFEFF"تاريخ","مسافة","ملاحظات"\r\n"2026-12-17",12.5,"\' =SUM(1,2)"\r\n'));
