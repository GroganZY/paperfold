'use strict';
// The press profile and layout below are both local to the current job.
const Pair=PaperPair;
let labels={...Pair.initial},labelDraft={...labels},linked=false,firstPlan,pairCache;
const labelFields=['w','h','n','minW','minH','inset'];
function pendingLabels(){return Object.keys(labels).some(k=>labels[k]!==labelDraft[k])}
function ensurePair(){return pairCache??=Pair.compare(state,labels,firstPlan)}
function reusePlan(){const a=ensurePair();return linked?a.after:a.now}
function chooseLabels(x,adopt=false){
 labels=Pair.clean(x);labelDraft={...labels};pairCache=null;
 linked=!!adopt&&ensurePair().gain>0;
 plan=linked?ensurePair().second:firstPlan;
 mode='best';off=0
}
function bindOffcuts(){
 const mark=()=>{
   const dirty=pendingLabels();
   for(const el of document.querySelectorAll('[data-act=labelcsv],[data-act=togglePair],[data-act=allfree],[data-act=ticket],[data-act=export]')){
     if(!el.dataset.normal)el.dataset.normal=el.dataset.act==='export'?'on':el.disabled?'off':'on';
     el.disabled=dirty||el.dataset.normal==='off'
   }
   $('#laberr').textContent=dirty?T('改动待试排，当前仍为原方案','Pending changes. Fit again to update the plan.'):'';
   $('.reuseBoard').classList.toggle('pending',dirty)
 };
 for(const key of labelFields){
  const el=$('[data-key="label-'+key+'"]');
  el.oninput=()=>{labelDraft[key]=el.value===''?null:Number(el.value);mark()}
 }
 $('#labelRot').onchange=e=>{
   labelDraft.rot=e.target.checked;
   $('#mixed').disabled=!labelDraft.rot;
   if(!labelDraft.rot)labelDraft.mixed=$('#mixed').checked=false;
   mark()
 };
 $('#mixed').onchange=e=>{labelDraft.mixed=e.target.checked;mark()};
 $('#scenario').onchange=e=>{
   if(!e.target.value)return;
   chooseLabels(Pair[e.target.value]);render()
 };
 mark()
}
function offcutGraphic(r){
 const t=labels.inset;
 const tags=r.labels.map(z=>`<rect x="${z.x-r.x}" y="${z.y-r.y}" width="${z.w}" height="${z.h}" stroke="white" stroke-width="${Math.min(.7,z.w/9,z.h/9)}" fill="${r.mixed&&z.w!==labels.w?'#d9863d':'#166354'}"/>`).join('');
 return `<div class="rem"><div class="bar"><b>${T('纸张','Sheet')} ${r.s+1} · R${r.j+1}　${r.w} × ${r.h} mm</b><strong>× ${r.labels.length}</strong></div>
 <div><svg viewBox="0 0 ${r.w} ${r.h}" role="img" aria-label="${r.labels.length} ${T('枚标签','labels')}"><rect width="100%" height="100%" fill="#e9e6d9"/>${tags}</svg></div>
 <small>${r.mixed?T('橙色区域旋转 90°','Orange labels rotated 90°'):r.labels[0].w===labels.w?T('原方向','Upright'):T('旋转 90°','Rotated 90°')} · ${r.w-2*t} × ${r.h-2*t} mm ${T('可用','usable')}</small></div>`
}
function offcuts(){
 const a=ensurePair(),{list,items,capacity}=reusePlan(),used=list.filter(r=>r.labels.length);
 const blocked=list.filter(r=>r.blocked).length;
 const preset=['initial','press','mixedDemo'].find(id=>Object.keys(labels).every(k=>labels[k]===Pair[id][k]));
 const buttons=a.gain?B('togglePair',linked?T('恢复原排版','Restore original'):T('采用联合排版','Plan both jobs'),linked?'rotate-ccw':'layers',linked?'':'primary'): '';
 const l=labelDraft;
 const fields=(keys,titles,min)=>`<div class="specs labels">${keys.map((k,i)=>lab(titles[i],num('label-'+k,l[k],titles[i],min,k==='n'?500:3000))).join('')}</div>`;
 return `<div class="bar pagehead"><div class="title"><h1>${T('余料再用','Plan the next order')}</h1><span class="tagline">${jobTitle(sample)} · ${state.gap} mm ${T('间隔','gap')}</span></div>
 <select id="scenario" aria-label="${T('标签样例','Label example')}">${!preset?'<option selected value="">'+T('自定标签','Custom labels')+'</option>':''}${['initial','press','mixedDemo'].map((id,i)=>`<option value="${id}" ${id===preset?'selected':''}>${[T('基础样例 · 60 × 30','Basic · 60 × 30'),T('进纸测试 · 50 × 25','Feed test · 50 × 25'),T('混排测试 · 80 × 40','Split test · 80 × 40')][i]}</option>`).join('')}</select></div>
 <div class="desk reuseDesk"><aside class="box stock"><h2>${T('标签订单','Label order')}</h2>
 ${fields(['w','h','n'],[T('宽 mm','Width mm'),T('高 mm','Height mm'),T('数量','Quantity')],1)}
 <label class="switch"><input type="checkbox" id="labelRot" ${checked(l.rot)}>${T('允许标签旋转','Allow label rotation')}</label>
 <label class="switch"><input type="checkbox" id="mixed" ${checked(l.mixed)} ${l.rot?'':'disabled'}>${T('同一块余料允许两个方向','Allow two orientations per offcut')}</label>
 <div class="sep"><h3>${T('设备进纸限制','Feed limits')} · mm</h3>${fields(['minW','minH','inset'],[T('最小宽度','Min width'),T('最小高度','Min height'),T('四边留白','Inset')],0)}
 <small>${T('按余料原方向进纸。填 0 可忽略该项限制。','Offcuts feed as shown. Use 0 to ignore a limit.')}</small></div>
 <p class="err" id="laberr" role="alert"></p>${B('fit',T('试排标签','Fit labels'),'layout-grid','primary wide')}
 <div class="bar mini">${B('allfree',T('余料明细','All offcuts'),'table-2','flat link')}${B('labelreset',T('还原输入','Undo edits'),'rotate-ccw','flat')}</div>
 </aside><section class="box board reuseBoard">
 <div class="bar boardtop"><div><div class="kicker">${linked?T('联合排版','Both jobs'):T('原排版可放','Original layout')}</div><div class="result"><strong>${items.length}</strong><span>/ ${labels.n}</span></div></div>
 <div class="metric"><div><b>${used.length}</b><small>${T('使用余料','Offcuts used')}</small></div><div><b>${labels.n-items.length}</b><small>${T('仍需补印','Still needed')}</small></div></div></div>
 <div class="delta bar"><div><strong>${a.gain?T('同样用 '+plan.best.length+' 张纸，标签 '+a.now.items.length+' → '+a.after.items.length+' 枚',a.now.items.length+' → '+a.after.items.length+' labels on the same '+plan.best.length+' sheets'):items.length===labels.n?T('当前排版已满足两单','Both orders fit'):T('同样张数下未找到更优布局','No improvement at this sheet count')}</strong>
 <small>${a.gain?T('第一单 '+a.beforeCuts+' → '+a.afterCuts+' 刀 · 余料 '+a.beforeUsed+' → '+a.afterUsed+' 块 · 须在开印前选用','First job '+a.beforeCuts+' → '+a.afterCuts+' cuts · '+a.beforeUsed+' → '+a.afterUsed+' offcuts · choose before printing'):T('单张余料按进纸限制验算，容量合计 '+fmt(capacity)+' 枚','Total capacity after feed checks · '+fmt(capacity))}</small></div>${buttons}</div>
 <div class="remgrid" style="--used:${Math.min(2,Math.max(1,used.length))}">${used.length?used.map(offcutGraphic).join(''):`<p>${T('当前条件下没有可用余料，请核对标签大小及进纸限制。','No usable offcuts. Check the label size and feed limits.')}</p>`}</div>
 <div class="bar footnote"><small>${T(blocked+' 块尺寸不足，无法进纸',blocked+' below feed size')}</small><div>${B('ticket',T('裁切工单','Cut ticket'),'printer','flat link')}${B('labelcsv',T('标签坐标 CSV','Label CSV'),'download','flat link',items.length?'':'disabled')}</div></div></section></div>`
}
function allOffcuts(){
 modal(T('余料明细','Offcut inventory'),`<p>${T('原纸左上角为坐标原点，单位毫米。','Millimeters from the top left of the full sheet.')}</p><div class="scroll"><table><tr><th>${T('纸张','Sheet')}</th><th>X, Y</th><th>mm</th><th>${T('已放 / 容量','Placed / fit')}</th></tr>${reusePlan().list.map(r=>`<tr><td>${r.s+1} · R${r.j+1}</td><td>${r.x}, ${r.y}</td><td>${r.w} × ${r.h}</td><td>${r.blocked?T('进纸过小','Below feed size'):r.labels.length+' / '+r.grid.fit}</td></tr>`).join('')}</table></div>`)
}
function exportLabels(){
 const {items,list}=reusePlan();
 csv('Paperfold-'+(linked?'paired':'standard')+'-labels',[['label','sheet','offcut','x_mm','y_mm','w_mm','h_mm','offcut_x_mm','offcut_y_mm','rotation_deg','feed_width_min','feed_height_min','inset_mm','gap_mm','paired'],...items.map(z=>{
  const r=list.find(o=>o.s===z.s&&o.j===z.j);
  return [z.id,z.s+1,'R'+(z.j+1),z.x,z.y,z.w,z.h,z.x-r.x,z.y-r.y,z.w===labels.w?0:90,labels.minW,labels.minH,labels.inset,state.gap,Number(linked)]
 })])
}
function ticketMarkup(){
 const title=jobTitle(sample)+(linked&&mode==='best'?T(' · 联合排版',' · Both jobs'):'');
 return PaperTicket.make({state,plan,mode,en,title,followUp:linked&&mode==='best'?{labels,fit:reusePlan()}:null})
}
function openTicket(){
 const markup=ticketMarkup();
 modal(T('裁切工单','Cut ticket'),`<iframe title="${T('工单预览','Ticket preview')}"></iframe><div class="bar mini"><small>${T('示意图不按实物比例印刷','Diagrams are not to scale')}</small>${B('ticketSave',T('保存独立工单','Save offline ticket'),'download','primary')}</div>`);
 $('dialog').classList.add('ticket');$('dialog iframe').srcdoc=markup
}
