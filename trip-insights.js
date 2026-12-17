(function(root){
 'use strict';
  function toCsv(rows){
    const cell=value=>{
      if(typeof value==='number'&&Number.isFinite(value))return String(value);
      const s=String(value??'');
      const safe=/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s)?"'"+s:s;
      return '"'+safe.replace(/"/g,'""')+'"';
    };
    return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
  }
  function downloadCsv(rows,filename){
    const url=URL.createObjectURL(new Blob([toCsv(rows)],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=filename;
    document.body.append(link);
    try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
  }
  function cost(km,rate,price){
    if(![km,rate,price].every(Number.isFinite)||km<0||rate<=0||rate>100||price<=0||price>1e6)return null;
    const liters=km*rate/100;
    return {liters:+liters.toFixed(3),cost:+(liters*price).toFixed(2)};
  }
 const api={toCsv,downloadCsv,cost};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.movementTools=api;
})(typeof globalThis!=='undefined'?globalThis:this);
