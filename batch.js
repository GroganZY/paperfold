'use strict';
// Both the CLI and browser regenerate the inputs from the same fixed seed.
function testOrders(){
 let seed=20261213;
 const rnd=n=>(seed=seed*16807%2147483647)%n;
 const pick=arr=>arr[rnd(arr.length)];
 return Array.from({length:100},(_,i)=>({
  width:297,height:420,margin:10,gap:2,turn:i%5!==0,
  orders:Array.from({length:2+rnd(4)},()=>({w:pick([40,54,70,90,105,120,148,180]),h:pick([35,48,54,70,90,105,148,210]),n:2+rnd(10),lock:rnd(6)===0}))
 }))
}
if(typeof module!=='undefined')module.exports={testOrders};
let batchRows=[],batchTarget,runId=0;
function evaluateLabels(profile){
 const target=profile==='mine'?labels:Pair.press;
 const id=++runId,rows=[],jobs=testOrders(),sum=k=>rows.reduce((n,r)=>n+r[k],0);
 modal(T('验证联合排版','Test both jobs'),`<p>${target.w} × ${target.h} mm　× ${target.n}　·　${T('最小进纸','Min feed')} ${target.minW} × ${target.minH} mm　·　${T('四边留白','Inset')} ${target.inset} mm</p>
 <div id="batch" aria-live="polite"><progress max="100" value="0"></progress><p>${T('本机正在复算 100 组订单','Replaying 100 jobs locally')}</p></div>`);
 $('dialog').classList.add('broad');
 const container=$('#batch');
 const tick=()=>{
   if(!container.isConnected||id!==runId)return;
   const start=performance.now();
   do{
    const j=rows.length,job=jobs[j],x=Pair.compare(job,target);
    rows.push({id:j+1,sheets:x.second.best.length,old:x.now.items.length,next:x.after.items.length,gain:x.gain,
     cuts:x.beforeCuts,after:x.afterCuts,pieces:x.beforeUsed,used:x.afterUsed});
   }while(rows.length<jobs.length&&performance.now()-start<24);
   if(rows.length<jobs.length){$('progress').value=rows.length;requestAnimationFrame(tick);return}
   batchRows=rows;batchTarget={...target};
   const changes=rows.filter(x=>x.gain),full=k=>rows.filter(x=>x[k]===target.n).length;
   const sorted=changes.slice().sort((a,b)=>((b.after-b.cuts)/b.gain)-((a.after-a.cuts)/a.gain));
   const cost=sorted[0];
   const caption=T('同一批 100 笔模拟印单，每笔另需 ','100 simulated print jobs. Each also needs ')+target.n+T(' 枚标签。两种方案首单用纸均为 ',' labels. Both use ')+sum('sheets')+T(' 张。',' sheets for the first jobs.');
   const labelsBefore=sum('old'),labelsAfter=sum('next');
   container.innerHTML=`<div class="batchresult"><small>${T('排下的标签总数','Total labels fitted')}</small><h2>${fmt(labelsBefore)} → ${fmt(labelsAfter)}　<span>+${sum('gain')}</span></h2>${caption}</div>
   <div class="scroll"><table><tr><th>${T('指标','Measure')}</th><th>${T('分别排','Separate')}</th><th>${T('联合排','Together')}</th></tr>
   ${[[T('全部排下的订单','Orders filled'),full('old'),full('next')],[T('第一单刀数','First-job cuts'),sum('cuts'),sum('after')],[T('使用余料块数','Offcuts used'),sum('pieces'),sum('used')]].map(([a,b,c])=>`<tr><td>${a}</td><td>${fmt(b)}</td><td>${fmt(c)}</td></tr>`).join('')}</table></div>
   <p>${T(changes.length+' 笔标签增加，'+(100-changes.length)+' 笔持平。',changes.length+' improved, '+(100-changes.length)+' tied. ')}${cost&&cost.after>cost.cuts?T('第 '+cost.id+' 笔多排 '+cost.gain+' 枚，但要多裁 '+(cost.after-cost.cuts)+' 刀。','Job '+cost.id+' gains '+cost.gain+(cost.gain===1?' label':' labels')+' at the cost of '+(cost.after-cost.cuts)+' extra cuts.'):''}</p>
   <div class="bar">${B('batchcsv',T('逐笔结果 CSV','Results CSV'),'download','primary')}${B('batch:mine',T('用我的标签重测','Test my label settings'),'rotate-cw','',pendingLabels()?'disabled':'')}</div>`
 };
 requestAnimationFrame(tick)
}
function saveBatch(){
 const l=batchTarget;
 csv('Paperfold-100-pairs',[['id','sheets','labels_before','labels_after','gain','cuts_before','cuts_after','offcuts_before','offcuts_after','w','h','demand','min_w','min_h','inset','rotate','mixed'],...batchRows.map(r=>[...Object.values(r),l.w,l.h,l.n,l.minW,l.minH,l.inset,Number(l.rot),Number(l.mixed)])])
}
