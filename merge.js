'use strict';
// Preserve learning history independently of the number of bound volumes.
const VolumeMerge=(()=>{
 const finite=(v,fallback=0)=>Number.isFinite(Number(v))?Number(v):fallback;
 function history(doc){
  if(Array.isArray(doc.contributions)&&doc.contributions.length)return doc.contributions;
  return [{title:doc.title,field:doc.field,date:doc.date,xp:doc.xp,sample:!!doc.sample,start:0,count:doc.pages.length}];
 }
 function entries(docs){return docs.flatMap(doc=>history(doc).map(c=>({...c,id:doc.id,merged:history(doc).length>1})))}
 function disciplines(doc){return [...new Set([doc.field,...history(doc).map(c=>c.field)])]}
 function counts(docs){const result={};for(const d of docs)for(const c of history(d))result[c.field]=(result[c.field]||0)+1;return result}
 function merge(docs,title,field,id){
  const t=String(title||'').trim().slice(0,100);
  if(!t||docs.length<2||new Set(docs.map(d=>d.id)).size!==docs.length||docs.some(d=>!d.pages?.length))throw Error('Invalid merge');
  let offset=0;const contributions=[],pages=[];
  for(const doc of docs){
   for(const c of history(doc))contributions.push({...c,start:offset+c.start});
   pages.push(...doc.pages);offset+=doc.pages.length;
  }
  return {id,title:t,field,date:Math.max(...docs.map(d=>finite(d.date))),xp:docs.reduce((sum,d)=>sum+finite(d.xp),0),
   sample:docs.every(d=>d.sample),activity:docs[0].activity||'notes',style:docs.every(d=>d.style===docs[0].style)?docs[0].style:'mixed',
   tags:[...new Set(docs.flatMap(d=>d.tags||[]))],ocrText:docs.map(d=>d.ocrText||'').filter(Boolean).join('\n\n'),
   note:docs.map(d=>d.note||'').filter(Boolean).join('\n\n'),pages,contributions};
 }
 // Old backups remain valid. A merged volume's per-study contributions must
 // cover all of its pages once, in order, so XP is capped per original study.
 function restoreHistory(raw,count,isField){
  if(!Array.isArray(raw)||raw.length<2||raw.length>count)return null;
  let start=0;const result=[];
  for(const c of raw){
   if(!c||typeof c.title!=='string'||!isField(c.field)||!Number.isInteger(c.start)||c.start!==start||!Number.isInteger(c.count)||c.count<1||start+c.count>count||!Number.isFinite(Number(c.date)))return null;
   result.push({title:c.title.slice(0,100),field:c.field,date:Number(c.date),xp:Math.max(0,Math.min(30*c.count+35,finite(c.xp))),sample:!!c.sample,start,count:c.count});start+=c.count;
  }
  return start===count?result:null;
 }
 return {history,entries,disciplines,counts,merge,restoreHistory};
})();
