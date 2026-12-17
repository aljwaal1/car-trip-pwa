(function(root){
 'use strict';
 const pad=n=>String(n).padStart(2,'0');
 const key=d=>[String(d.getFullYear()).padStart(4,'0'),pad(d.getMonth()+1),pad(d.getDate())].join('-');
 function validDate(value){
   if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
   const [year,month,day]=value.split('-').map(Number);
   const d=new Date(0);d.setFullYear(year,month-1,day);
   return year>=1&&key(d)===value;
 }
 function range(period,now=new Date()){
   if(period!=='7'&&period!=='30')return {from:'',to:''};
   const first=new Date(now.getFullYear(),now.getMonth(),now.getDate()-Number(period)+1,12);
   return {from:key(first),to:key(now)};
 }
 function select(rows,{from='',to='',source='all'}={}){
   return rows.filter(row=>{
     if(source!=='all'&&row.type!==source)return false;
     if(!(from||to))return true;
     return validDate(row.date)&&(!from||row.date>=from)&&(!to||row.date<=to);
   });
 }
 function summary(rows){
   const nonneg=x=>Number.isFinite(+x)&&+x>=0?+x:0;
   return rows.reduce((a,t)=>{
     const km=nonneg(t.km);
     a.count++;a.km+=km;a.minutes+=nonneg(t.minutes);
     a.maxSpeed=Math.max(a.maxSpeed,nonneg(t.maxSpeed));a.longest=Math.max(a.longest,km);
     return a;
   },{count:0,km:0,minutes:0,maxSpeed:0,longest:0});
 }
 const api={validDate,range,select,summary};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TripHistory=api;
})(globalThis);
