'use strict';
const {pack}=PaperEngine,{examples,reuse,measure}=PaperJobs;
const logo='<svg viewBox="0 0 36 36" width="33" height="33" aria-hidden="true"><path fill="#075447" d="M2 2h20v22H2zm0 25h20l-9 8H2zm23-25h9v22h-9z"/><path fill="#e7793f" d="M25 27h9v8H16z"/></svg>';
const colors=['#166354','#f5b571','#a9dacf','#f9da87','#a2bbdc','#ccb7db','#b3ca87','#dfac9d','#aabcc9','#e6d5b1'];
const code=i=>String.fromCharCode(65+i), part=r=>code(r.kind)+(r.i+1);
const fmt=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:1});
const perc=(n,d)=>(n*100/d).toFixed(1)+'%';
const jobTitle=i=>[T('校园开放日','Campus open day'),T('社团招新','Club fair'),T('图书馆通知','Library notices')][i]||T('自定工单','Custom job');
const clone=o=>JSON.parse(JSON.stringify(o));
const controls=['width','height','margin','gap','gsm'];
const tabNames=()=>[T('拼版','Layout'),T('余料再用','Offcuts'),T('对照测试','Benchmark'),T('实测记录','Field log')];
let sample=0,tab=0,state=clone(examples[0]),draft=clone(state),plan=pack(state),mode='best',off=0,problem='',edited=false;
firstPlan=plan;
let anchor=clone(state),anchorID=0,anchorFollow=null,edgeBackup=null,trialSetup=null;
let cutSheet=0,cutStep=0,cutMode='best',log=['','','','','',''],logJob='',entries=[];
const storage='paperfold.pairs.v1';
let storageWarning=false,trialDemo=false;
function getEntries(){
 const stored=JSON.parse(localStorage.getItem(storage)||'[]');
 if(!Array.isArray(stored)||stored.length>200)throw Error();
 for(const r of stored){
   measure(r.data);
   if(typeof r.name!=='string'||typeof r.setup!=='string'||typeof r.date!=='string')throw Error()
 }
 return stored
}
try{entries=getEntries()}catch{storageWarning=true}
window.addEventListener('storage',e=>{
 if(e.key!==storage||storageWarning)return;
 try{entries=getEntries()}catch{storageWarning=true}
 if(tab===3&&!$('dialog')&&!$('.loggrid input:focus,#logname:focus'))render()
});
function captureSetup(){
 if(!trialDemo&&!trialSetup)trialSetup=logSetup()
}
function logSetup(){return {...state,followUp:{...labels,linked}}}
function fieldStock(){
 const j=trialSetup||state, changed=trialSetup&&JSON.stringify(j)!==JSON.stringify(logSetup());
 return `${j.width} × ${j.height} mm · ${j.gsm} g/m²${changed?' · '+T('保留原工单','Original job retained'):''}`
}
en=!['#zh','#zh-press','#zh-paired'].includes(location.hash);
function setLang(){document.title='Paperfold · '+tabNames()[tab];document.documentElement.lang=en?'en':'zh-Hans'}
function header(){
 const opts=tabNames().map((s,i)=>B('tab:'+i,s,'','flat',`aria-pressed="${tab===i}"`)).join('');
 return `<header><div class="wrap"><div class="brand">${logo}Paperfold</div><nav>${opts}</nav><div class="tools">${B('lang',T('EN','中文'),'languages','flat')}${B('import',T('导入','Import'),'upload','flat imp')}${B('export',T('导出','Export'),'download','primary',isDirty()||pendingLabels()?'disabled':'')}</div></div></header>`
}
const isDirty=()=>JSON.stringify(state)!==JSON.stringify(draft);
const checked=v=>v?'checked':'';
const num=(key,val,label,min=1,max=3000)=>`<input aria-label="${esc(label)}" data-key="${key}" inputmode="numeric" type="number" min="${min}" max="${max}" step="1" value="${esc(val??'')}">`;
const lab=(name,field)=>`<label>${name}${field}</label>`;
const chip=i=>`<i style="--c:${colors[i]};color:${i?'#153731':'white'}">${code(i)}</i>`;
function inputs(){
 const d=draft;
 const sizes=[[297,420,'A3'],[210,297,'A4'],[420,594,'A2'],[0,0,T('自定','Custom')]];
 const choice=sizes.findIndex(([w,h])=>w===d.width&&h===d.height);
 const titles=[T('宽','Width'),T('高','Height'),T('件数','Qty')];
 const row=(r,i)=>`<div class="piece">${chip(i)}${['w','h','n'].map((k,j)=>num(i+'-'+k,r[k],code(i)+' '+titles[j],1,j===2?120:3000)).join('')}${B('lock:'+i,'',r.lock?'lock-keyhole':'lock-keyhole-open','square flat',`aria-label="${T('固定方向','Lock orientation')} ${code(i)}" aria-pressed="${!!r.lock}" title="${T('固定方向','Lock orientation')}"`)}${square('remove:'+i,T('移除','Remove')+' '+code(i),'x')}</div>`;
 return `<aside class="box stock">
 <div class="bar"><h2>${T('印件清单','Print order')}</h2>${B('reset',anchorID<0?T('恢复导入','Restore job'):T('还原','Reset'),'rotate-ccw','flat')}</div>
 <div class="piece headings"><span>ID</span>${titles.map(t=>`<span>${t}</span>`).join('')}<span>${T('锁定','Lock')}</span></div>
 ${d.orders.map(row).join('')}
 <div class="bar add">${B('add',T('添加规格','Add size'),'plus','flat',d.orders.length>=10?'disabled':'')}<small>${T('含出血 · 毫米','Incl. bleed · mm')}</small></div>
 <div class="sep bar"><h3>${T('纸张和设备','Stock & press')}</h3>${B('edge',d.margin===0&&d.gap===0?T('恢复留边','Press preset'):T('无边距','Borderless'),'','flat link')}</div>
 <div class="stocksize"><select id="format" aria-label="${T('纸张','Paper')}">${sizes.map(([w,h,name],i)=>`<option value="${w},${h}" ${i===(choice<0?3:choice)?'selected':''}>${name}</option>`).join('')}</select>${num('width',d.width,'Sheet width',20)}<span>×</span>${num('height',d.height,'Sheet height',20)}</div>
 <div class="specs">${lab(T('留边 mm','Margin mm'),num('margin',d.margin,'Margin',0,200))}${lab(T('间隔 mm','Gap mm'),num('gap',d.gap,'Gap',0,50))}${lab(T('克重 g/m²','Stock g/m²'),num('gsm',d.gsm,'GSM',1,1500))}</div>
 <label class="switch"><input type="checkbox" id="rotate" ${checked(d.turn)}><span>${T('允许转向 90°','Allow 90° rotation')}</span></label>
 <div role="alert" id="issue" class="err">${esc(problem)}</div>
 <div id="pendingReset" ${isDirty()?'':'hidden'}>${B('cancelDraft',T('放弃改动，恢复上次计算','Revert unsaved edits'),'rotate-ccw','flat link')}</div>${B('apply',T('重新排版','Recalculate'),'layout-grid','primary wide')}</aside>`
}
function drawing(p,idx,options={}){
 const {width:w,height:h,margin:m}=state,s=Math.min(w,h);
 const prefix=options.prefix||'sheet'+idx,cut=options.cut;
 let pieces='';
 for(const r of p.placed){
   const {w:a,h:b,x,y,kind:k}=r;
   const fs=Math.min(s*(options.prefix ? .053 : .061),a/(part(r).length*.83),b*.36),fill=k?'#183832':'#fff';
   const mid=x+a/2,my=y+b/2,two=fs>6&&a>=fs*4.4&&b>fs*2.6;
   pieces+=`<g><title>${part(r)} · ${a} × ${b} mm${r.rot?' · 90°':''}</title><rect x="${x}" y="${y}" width="${a}" height="${b}" fill="${colors[k]}" stroke="white" stroke-width="${Math.min(.55,a/16,b/16)}"/>${fs>=s*.022?`<text x="${mid}" y="${my+fs*(two?-.04:.34)}" fill="${fill}" font-size="${fs}" font-weight="700">${part(r)}${two?`<tspan x="${mid}" dy="${fs*1.08}" font-size="${fs*.76}" font-weight="500">${a} × ${b}</tspan>`:''}</text>`:''}</g>`
 }
 const line=(c,i)=>`<line x1="${c.axis==='x'?c.at:c.from}" y1="${c.axis==='y'?c.at:c.from}" x2="${c.axis==='x'?c.at:c.to}" y2="${c.axis==='y'?c.at:c.to}" stroke="${i===cut?'#ce3613':'#123832'}" stroke-width="${i===cut?3:1.1}" stroke-dasharray="${i===cut?'none':'4 3'}" vector-effect="non-scaling-stroke"/>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" class="sheet" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" font-family="DM, Arial, sans-serif" text-anchor="middle" role="img" aria-label="${T('纸张','Sheet')} ${idx+1} · ${p.placed.length} ${T('件','pcs')}">
 <defs><pattern id="${prefix}" width="${s/48}" height="${s/48}" patternUnits="userSpaceOnUse" patternTransform="rotate(43)"><rect width="100%" height="100%" fill="#f1f1e6"/><path d="M0 0 V${s/48}" stroke="#a1ac98" stroke-width="${s/310}"/></pattern></defs>
 <rect width="100%" height="100%" fill="#fff"/><rect x="${m}" y="${m}" width="${w-2*m}" height="${h-2*m}" fill="#fff" stroke="#aab8b3" stroke-width=".7" stroke-dasharray="3 2"/>
 ${p.free.map(r=>`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="url(#${prefix})"/>`).join('')}
 ${pieces}${cut>=0?p.cuts.slice(0,cut+1).map(line).join(''):''}</svg>`
}
function board(){
 const {width:w,height:h,margin:m,gap:g,gsm}=state;
 const pages=plan[mode],n=pages.length,stock=w*h;
 const {baseline,best,area,lower}=plan,diff=baseline.length-best.length;
 const shown=pages.slice(off,off+4);
 const focus=n===lower;
 const opt=mode==='best';
 return `<section class="box board">
 <div class="bar boardtop"><div><div class="kicker">${linked?T('联合排版 · 预计用纸','Both jobs · Sheet estimate'):T('预计用纸','Sheet estimate')}</div><div class="result"><span>${baseline.length}</span>${I('arrow-right')}<strong>${best.length}</strong><b>${T('张','sheets')}</b></div></div>
 <div class="metric"><div><b>${perc(area,n*stock)}</b><small>${opt?T('优化利用率','Planned yield'):T('按行利用率','Row yield')}</small></div><div><b>${fmt(diff*stock*gsm/1e6)} g</b><small>${T('预计少领原纸','Less input stock')}</small></div></div></div>
 <div class="bar switches"><div class="seg">${B('mode:baseline',T('按行','Rows'),'','',`aria-pressed="${!opt}"`)}${B('mode:best',T('优化后','Optimized'),'','',`aria-pressed="${opt}"`)}</div><button type="button" id="bound" data-act="proof">${focus?I('check'):I('info')} ${focus?T('达面积下限','Area minimum reached'):T('面积下限','Area lower bound')} · ${lower} ${T('张','sheets')} ${I('chevron-right')}</button></div>
 <div class="surface" style="--n:${shown.length}">${shown.map((p,j)=>{
  const i=j+off;
  return `<button type="button" data-act="cuts:${i}" class="sheetbtn" aria-label="${T('查看裁切顺序','View cuts for sheet')} ${i+1}"><span class="bar"><b>${T('纸张','Sheet')} ${String(i+1).padStart(2,'0')}</b><small>${p.placed.length} ${T('件','pcs')}</small></span><span class="paperframe">${drawing(p,i)}</span><span class="cutlink">${I('scissors')} ${p.cuts.length} ${T('次裁切','cuts')} ${I('chevron-right')}</span></button>`
 }).join('')}</div>
 ${n>4?`<div class="pager">${B('prev','','chevron-left','square',`aria-label="Previous" ${off===0?'disabled':''}`)}${off+1}–${off+shown.length} / ${n}${B('next','','chevron-right','square',`aria-label="Next" ${off+4>=n?'disabled':''}`)}</div>`:''}
 <div class="bar footnote"><div><i class="hatch"></i>${T('余料','Offcuts')} <span>·</span> ${w-2*m} × ${h-2*m} mm ${T('可用','printable')} <span>·</span> ${g} mm ${T('间隔','gap')}</div>${B('tab:1',T('检查余料','Check offcuts')+' '+I('arrow-right'),'','flat link')}</div>
 </section>`
}
function layout(){
 return `<div class="bar pagehead"><div class="title"><h1>${jobTitle(sample)}</h1><span class="tagline">${plan.count} ${T('件','pieces')} · ${state.width} × ${state.height} mm</span></div>
 <select id="example" aria-label="${T('示例工单','Example job')}">${[0,1,2].map(i=>`<option value="${i}" ${sample===i?'selected':''}>${T('样例','Sample')} · ${jobTitle(i)}</option>`).join('')}${sample<0?`<option selected value="-1">${T('自定工单','Custom job')}</option>`:''}</select></div>
 <div class="desk">${inputs()}${board()}</div>`
}


function previewCut(){
 const p=plan[cutMode][cutSheet],c=p.cuts[cutStep];
 return `<div class="cutview"><div>${drawing(p,cutSheet,{prefix:'detail',cut:cutStep})}</div><div><h3>${cutMode==='best'?T('优化方案','Optimized'):T('按行方案','Rows')} · ${p.placed.length} ${T('件','pieces')}</h3><p>${T('先裁去每边','Trim each edge by')} ${state.margin} mm. ${T('坐标从原纸左上角起算。','Coordinates start at the original top left.')}</p>
 ${c?`<div class="cutstep"><b>${T('第','Cut')} ${cutStep+1} / ${p.cuts.length}</b><p>${c.axis.toUpperCase()} = ${c.at} mm</p><span>${c.axis==='x'?T('竖切','Vertical'):T('横切','Horizontal')} · ${c.from} → ${c.to} mm</span></div>
 <input id="slide" type="range" min="0" max="${p.cuts.length-1}" value="${cutStep}" aria-label="Cut number">
 <div class="bar">${B('backcut',T('上一步','Back'),'chevron-left','',cutStep?'':'disabled')}${B('forwardcut',T('下一刀','Next cut'),'chevron-right','primary',cutStep===p.cuts.length-1?'disabled':'')}</div>`:`<p>${T('留边后无需裁切','No cuts after trimming')}</p>`}
 ${B('cutcsv',T('全部裁切顺序 CSV','All cuts · CSV'),'file-down','wide')}
 </div></div>`
}
function study(){
 const a=PaperStudy;
 return `<div class="pagehead"><h1>${T('100 笔模拟印单','100 simulated print orders')}</h1><span class="tagline">A3 · 10 mm ${T('留边','margin')} · 2 mm ${T('间隔','gap')} · ${T('种子','Seed')} ${a.seed}</span></div>
 <div class="desk evidence"><section class="box"><div class="bar"><h2>${T('同一批订单的总用纸','Total sheets for the same jobs')}</h2><b class="badge">${T('模拟','Simulation')}</b></div>
 ${[a.rows,a.tallFirst,a.search].map((n,i)=>`<div class="track"><div class="bar"><span>${[T('输入顺序 · 按行','Rows in input order'),T('按高度排序 · 按行','Rows, tallest first'),T('优化后','Paperfold')][i]}</span><strong>${n}</strong></div><div><i style="width:${100*n/Math.max(a.rows,a.tallFirst)}%"></i></div></div>`).join('')}
 <div class="note">${T('对比输入顺序，','Against input order, ')}<b>${a.wins} ${T('笔少用纸','used fewer sheets')}</b> · ${a.ties} ${T('笔持平','tied')}. ${T('对比高度排序','Against tall-first rows')} · ${a.sortedWins} ${T('胜','wins')} / ${a.sortedTies} ${T('平','ties')} / ${a.losses} ${T('负','losses')}</div><div class="batchbtn">${B('batch:ref',T('复算 100 组双订单','Replay 100 paired orders'),'layers','flat link')}<small>50 × 25 mm · 36 ${T('枚标签','labels')}</small></div></section>
 <aside class="box"><h2>${T('如何复核','How to check')}</h2><p>${T('对每笔订单保留相同的纸张、尺寸、间隔和转向限制。128 次搜索保留输入顺序基线。','The paper, pieces, gap and rotation rules stay fixed within each comparison. The 128 trials also keep the original row plan as a fallback.')}</p><h3>${a.lower} / 100 ${T('达到面积下限','hit the area bound')}</h3><p>${T('其余没有最优证明。这组数据测算法行为，真实印务效果需要称量。','Other layouts may improve. Generated jobs test the algorithm. Shop waste needs a scale.')}</p><code>node benchmark.cjs</code>${B('tab:3',T('实测记录','Open field log')+' '+I('arrow-right'),'','primary wide')}</aside></div>`
}
function field(){
 const caption=[T('合格件数','Accepted pcs'),T('废纸 g','Discarded g'),T('重印张数','Reprints')];
 return `<div class="pagehead"><h1>${T('记录称重结果','Measure what reached the bin')}</h1><span class="tagline">${T('按同订单配对 · 每 100 件合格成品','Matched runs · Grams per 100 accepted pieces')}</span></div>
 <div class="desk evidence"><section class="box">
 <div class="bar"><h2>${T('一组配对实测','Paired field trial')}</h2>${B('clear',T('清空输入','Clear form'),'rotate-ccw','flat')}</div>
 <div id="sampleLog">${trialDemo?'<strong>'+T('示例数据 · 不计入实测','Example only · Excluded from trials')+'</strong>':B('illustrate',T('带入示例','Try sample values'),'','flat link',logJob||log.some(x=>x!=='')?'disabled':'')}</div>
 <div class="bar trialname"><input id="logname" type="text" placeholder="${T('匿名批次编号','Anonymous batch ID')}" aria-label="Batch ID" maxlength="36" value="${esc(logJob)}"><small>${fieldStock()}</small></div>
 <div class="loggrid"><span></span>${caption.map(x=>`<label>${x}</label>`).join('')}${[T('原流程','Current'),T('优化后','Paperfold')].map((v,k)=>`<strong>${v}</strong>`+caption.map((x,j)=>num('log-'+(3*k+j),log[3*k+j],v+' '+x,0,1e6).replace('step="1"',j===1?'step="any"':'step="1"')).join('')).join('')}</div>
 <div id="feedback" class="note" aria-live="polite"></div>
 <div class="bar"><small>${T('本浏览器记录','Records here')} · ${entries.length}</small>${trialDemo?B('demoCSV',T('导出示例 CSV','Sample CSV'),'download','primary'):B('record',T('保存一组','Save pair'),'save','primary')}</div>
 <div id="logerr" role="alert" class="err"></div></section>
 <aside class="box"><h2>${T('七天回访','Seven days later')}</h2><p>${T('同一订单、同一纸张，分别按现有流程和优化方案试印。留足七天复用余料。','Compare matched orders on the same stock. Give both runs seven days to reuse any offcuts.')}</p><p>${T('称量实际丢弃的纸张，包括报废重印。单独记录重印张数和合格件数。','Weigh discarded paper, including rejected prints. Count reprints and accepted pieces separately.')}</p><p>${T('只保存在本浏览器。请导出备份。','Stored in this browser only. Export to keep a copy.')}</p>${B('logs',T('查看与导出记录','Review & export trials'),'clipboard-list','wide',entries.length?'':'disabled')}</aside></div>`
}
function updateLog(){
 const box=$('#feedback');if(!trialDemo)$('[data-act=illustrate]').disabled=!!logJob||log.some(x=>x!=='');
 if(storageWarning)$('#logerr').textContent=T('本地保存不可用，请及时导出。','Local storage unavailable. Export before leaving.');
 try{
   if(log.some(x=>x===''))throw Error();
   const {base,run,delta}=measure(log.map(Number));
   box.innerHTML=`<b>${fmt(base)} → ${fmt(run)} g</b> · ${fmt(Math.abs(delta))} g ${delta>=0?T('减少','less'):T('增加','more')} / 100 ${T('件','pcs')}`;
   $('[data-act=record],[data-act=demoCSV]').disabled=false
 }catch{
   box.textContent=T('请填完六格，合格件数须大于零。','Enter all six measurements. Accepted counts must be positive.');
   $('[data-act=record],[data-act=demoCSV]').disabled=true
 }
}
function render(){
 setLang();
 app.innerHTML=header()+`<main class="wrap">${[layout,offcuts,study,field][tab]()}<footer class="bar"><span>${T('离线计算 · 毫米 · 估算结果须经试印验证','Offline · Millimeters · Verify estimates with a test print')}</span>${pendingLabels()&&tab!==1?B('tab:1',T('标签改动待试排','Review pending labels'),'','flat link'):''}${B('method',T('计算方法','How it works'),'circle-help','flat')}</footer></main>`;
 if(tab===0)bindOrder();
 if(tab===1)bindOffcuts();
 if(tab===3){
   $('#logname').oninput=e=>{captureSetup();logJob=e.target.value;updateLog()};
   for(const el of document.querySelectorAll('[data-key]'))el.oninput=()=>{captureSetup();log[+el.dataset.key.split('-')[1]]=el.value;updateLog()};
   updateLog()
 }
}



function describe(err){
 const key=err.message.split(':')[0];
 return ({count:T('1–10 种规格，件数合计 1–120','Use 1–10 sizes, 1–120 pieces total'),sheet:T('纸边长须为整数 20–3000 mm','Sheet edges must be 20–3000 mm'),gsm:T('克重须为整数 1–1500','Use 1–1500 g/m²'),size:T('请检查尺寸、方向和可用范围，规格 ','Check dimensions, rotation and printable area for ')+code(+err.message.split(':')[1]),margin:T('四边留边须在 0–200 mm 内并留有可印区域','Use 0–200 mm margins with space left to print'),gap:T('间隔范围 0–50 mm','Gap must be 0–50 mm')})[key]||T('请填写有效整数','Enter whole numbers')
}
function solveJob(s){
 if(!Number.isInteger(s.gsm)||s.gsm<1||s.gsm>1500)throw Error('gsm');
 return pack(s)
}
function run(next=draft,example=sample,replace=false,follow=null){
 try{
  const newPlan=solveJob(next);
  if(replace){anchor=clone(next);anchorID=example;anchorFollow=follow;edgeBackup=null}
  state=clone(next);draft=clone(next);
  const same=example>=0&&JSON.stringify(next.orders.map(({w,h,n})=>[w,h,n]))===JSON.stringify(examples[example].orders.map(({w,h,n})=>[w,h,n]));
  sample=same?example:-1;
  firstPlan=newPlan;plan=newPlan;pairCache=null;
  if(follow)chooseLabels(follow,follow.linked);
  else if(linked&&!replace){
   const pending=labelDraft;chooseLabels(labels,true);labelDraft=pending
  }
  else linked=false;
  mode='best';off=0;problem='';tab=0
 }catch(e){problem=describe(e)}
 render();
 if(problem)$('#issue')?.scrollIntoView({block:'nearest'})
}
function lockDirty(){
 if(tab!==0||!isDirty())return;
 $('#pendingReset').hidden=false;
 $('#bound').textContent=T('改动待计算 · 下方为上次结果','Pending changes · Last layout shown');
 $('#bound').classList.add('warn');$('#bound').disabled=true;
 document.querySelectorAll('.sheetbtn,[data-act=export],[data-act^="tab:"],[data-act^="mode:"]').forEach(x=>x.disabled=true)
}
function bindOrder(){
 $('#example').onchange=e=>{let i=+e.target.value;if(i>=0)run(examples[i],i,true)};
 $('#format').onchange=e=>{const [w,h]=e.target.value.split(',').map(Number);if(!w)return $('[data-key=width]').focus();draft.width=w;draft.height=h;render()};
 $('#rotate').onchange=e=>{draft.turn=e.target.checked;run()};
 for(const el of document.querySelectorAll('[data-key]'))el.oninput=()=>{
  const [key,f]=el.dataset.key.split('-'),v=el.value===''?null:Number(el.value);
  if(f)draft.orders[+key][f]=v;else draft[key]=v;
  if(key==='width'||key==='height')$('#format').value='0,0';
  if(!isDirty()){const key=el.dataset.key;problem='';render();$('[data-key="'+key+'"]').focus();return}
  lockDirty()
 };
 lockDirty()
}
function showCuts(i){
 cutSheet=i;cutMode=mode;cutStep=0;
 modal(T('纸张 ','Sheet ')+(i+1)+' · '+T('裁切顺序','Cut sequence'),'<div id="cuts"></div>');
 $('dialog').classList.add('broad');
 updateCut()
}
function updateCut(){
 $('#cuts').innerHTML=previewCut();
 if($('#slide'))$('#slide').oninput=e=>{cutStep=Number(e.target.value);const tmp=document.createElement('div');tmp.innerHTML=previewCut();for(const sel of ['.sheet','.cutstep','[data-act=backcut]','[data-act=forwardcut]'])$('#cuts '+sel).replaceWith(tmp.querySelector(sel))}
}
function exportCuts(md){
 csv('Paperfold-'+md+'-cuts',[['sheet','step','axis','at_mm','from_mm','to_mm','trim_each_edge_first_mm'],...plan[md].flatMap((p,i)=>p.cuts.length?p.cuts.map((c,j)=>[i+1,j+1,c.axis,c.at,c.from,c.to,state.margin]):[[i+1,0,'','','','',state.margin]])])
}
function exportPieces(){
 csv('Paperfold-'+mode,[['sheet','type','id','x_mm','y_mm','width_mm','height_mm','rotated','sheet_w','sheet_h','margin_mm','gap_mm','gsm'],...plan[mode].flatMap((p,i)=>[...p.placed,...p.free].map((r,j)=>[i+1,'kind'in r?'piece':'offcut','kind'in r?part(r):'R'+(j-p.placed.length+1),r.x,r.y,r.w,r.h,r.rot?1:0,state.width,state.height,state.margin,state.gap,state.gsm]))])
}
function showExport(){
 const list=plan[mode];
 modal(T('导出工单','Export job'),`<p>${mode==='best'?(linked?T('联合排版','Both jobs'):T('优化后','Optimized')):T('按行排列','Input rows')} · ${list.length} ${T('张','sheets')} · ${T('原纸左上角为原点','Origin at top left of full sheet')}</p><div class="downloads">${B('ticket',T('预览裁切工单 · 打印或另存为 PDF','Cut ticket · Print or save as PDF'),'printer','primary')}${B('csv',T('印件与余料坐标 CSV','Pieces & offcuts · CSV'),'table-2')}${B('allcuts',T('裁切顺序 CSV','Cut sequence · CSV'),'scissors')}${B('saveorder',T('保存工单 JSON','Save order · JSON'),'save')}
 <div class="bar"><select id="which" aria-label="Sheet">${list.map((p,i)=>`<option value="${i}">${T('纸张','Sheet')} ${i+1}</option>`).join('')}</select>${B('svg',T('排版示意图 SVG','Layout diagram · SVG'),'download')}</div></div><small>${T('示意图含标签与颜色，仅供核对。','Diagrams contain labels and color. Check before printing.')}</small>`)
}
function showImport(){
 modal(T('导入尺寸','Import order'),`<p>${T('粘贴三列或四列，无标题行。顺序为宽、高、数量、固定方向（1 或 0）。采用当前纸张设置。','Paste width, height, quantity and optional rotation lock (1 or 0). Omit headers. Current stock settings apply.')}</p><textarea id="paste" aria-label="Paste order" class="mono" maxlength="12000" placeholder="148,105,8,0&#10;90,54,12,0&#10;70,210,3,0"></textarea><p>${T('或加载 Paperfold JSON / CSV 文件','Or read a Paperfold JSON or plain CSV order')}</p><input type="file" id="open" accept=".csv,.txt,.json"><p>${B('read',T('导入并计算','Import & plan'),'upload','primary wide')}</p>`);
 const paste=$('#paste'),read=$('[data-act=read]'),issue=$('#problem');
 let request=0;
 const update=()=>{read.disabled=!paste.value.trim();issue.textContent=''};
 paste.oninput=()=>{request++;$('#open').value='';update()};
 $('#open').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  const id=++request;paste.value='';update();
  if(file.size>12000){issue.textContent=T('文件最大 12,000 字节','File limit is 12,000 bytes');return}
  try{
    const v=await file.text();if(id!==request||!paste.isConnected)return;
    paste.value=v;update();
    if(read.disabled)issue.textContent=T('文件为空','The file is empty')
  }catch{if(id===request)issue.textContent=T('文件读取失败','Could not read the file')}
 };update()
}
function readOrder(){
 const text=$('#paste').value.trim();
 try{
   let s,follow=null;
   if(text.startsWith('{')){
     const data=JSON.parse(text);
     if('followUp'in data){
       if(typeof data.followUp?.linked!=='boolean')throw Error('format');
       follow={...Pair.clean(data.followUp),linked:data.followUp.linked}
     }
     s=Object.fromEntries([...controls,'turn'].map(k=>[k,data[k]]));
     s.orders=data.orders.map(({w,h,n,lock=false})=>({w,h,n,lock}));
   }else{
    s={...draft,orders:text.split(/\r?\n/).filter(l=>l.trim()).map(l=>{
     const a=l.trim().split(/[,;\t]/).map(x=>x.trim());
     if(a.length<3||a.length>4||a.some(v=>!/^\d+$/.test(v))||(a.length===4&&!/^[01]$/.test(a[3])))throw Error('format');
     return {w:+a[0],h:+a[1],n:+a[2],lock:a[3]==='1'}
    })};
   }
   solveJob(s);finish();run(s,-1,true,follow)
 }catch(e){$('#problem').textContent=/^(sheet|count|margin|gap|gsm|size)/.test(e.message)?describe(e):T('请检查格式、列数和方向值','Check the order format, columns and lock flags')}
}
function action(cmd,k){
 const i=Number(k);
 if(cmd==='tab'){tab=i;mode='best';off=0;render();window.scrollTo(0,0);return}
 if(cmd==='batch')return evaluateLabels(k);
 if(cmd==='batchcsv')return saveBatch();
 if(cmd==='apply')return run();
 if(cmd==='ticket')return openTicket();
 if(cmd==='ticketSave')return download('Paperfold-'+(linked&&mode==='best'?'paired':mode)+'-ticket.html',ticketMarkup(),'text/html;charset=utf-8');
 if(cmd==='labelreset'){labelDraft={...labels};render();return}
 if(cmd==='togglePair'){
   const a=ensurePair();if(!a.gain||pendingLabels())return;
   linked=!linked;plan=linked?a.second:a.first;mode='best';off=0;render();
   $('[data-act=togglePair]').focus({preventScroll:true});
   return
 }
 if(cmd==='reset')return run(anchor,anchorID,true,anchorFollow);
 if(cmd==='cancelDraft'){draft=clone(state);problem='';return render()}
 if(cmd==='edge'){
   if(draft.margin===0&&draft.gap===0){
     Object.assign(draft,edgeBackup||{margin:10,gap:2});edgeBackup=null
   }else{
     if(Number.isInteger(draft.margin)&&Number.isInteger(draft.gap))edgeBackup={margin:draft.margin,gap:draft.gap};
     draft.margin=0;draft.gap=0
   }
   return run()
 }
 if(cmd==='add'){draft.orders.push({w:60,h:30,n:1});render();return}
 if(cmd==='remove'){if(draft.orders.length<=1)return flash(T('至少保留一个规格','Keep one size'));draft.orders.splice(i,1);return render()}
 if(cmd==='lock'){draft.orders[i].lock=!draft.orders[i].lock;return run()}
 if(cmd==='mode'){mode=k;off=0;return render()}
 if(cmd==='prev'||cmd==='next'){off+=cmd==='next'?4:-4;return render()}
 if(cmd==='import')return showImport();
 if(cmd==='read')return readOrder();
 if(cmd==='export')return showExport();
 if(cmd==='saveorder')return download('Paperfold-order.json',JSON.stringify(logSetup(),null,2),'application/json');
 if(cmd==='csv')return exportPieces();
 if(cmd==='allcuts'||cmd==='cutcsv')return exportCuts(cmd==='cutcsv'?cutMode:mode);
 if(cmd==='svg'){const j=+$('#which').value;return download('Paperfold-'+mode+'-'+(j+1)+'.svg',drawing(plan[mode][j],j),'image/svg+xml')}
 if(cmd==='cuts')return showCuts(i);
 if(cmd==='backcut'||cmd==='forwardcut'){cutStep+=cmd==='forwardcut'?1:-1;updateCut();$('dialog [data-act="'+cmd+'"]:not(:disabled)')?.focus();return}
 if(cmd==='fit'){
   try{chooseLabels(labelDraft,linked);render();if(matchMedia('(max-width:940px)').matches)$('.reuseBoard').scrollIntoView({block:'start'})}
   catch{$('#laberr').textContent=T('尺寸 1–3000，数量 1–500，进纸与留边 0–3000，均为整数','Use integers. Size 1–3000, quantity 1–500, feed limits 0–3000.')}
   return
 }
 if(cmd==='allfree')return allOffcuts();
 if(cmd==='labelcsv')return exportLabels();
 if(cmd==='illustrate'){trialSetup=null;trialDemo=true;logJob='EXAMPLE';log=['100','42','2','100','31','1'];return render()}
 if(cmd==='demoCSV')return csv('Paperfold-sample-only',[['data','base_accepted','base_discard_g','base_reprint_sheets','test_accepted','test_discard_g','test_reprint_sheets'],['ILLUSTRATION ONLY',...log.map(Number)]]);
 if(cmd==='clear'){trialSetup=null;trialDemo=false;logJob='';log=Array(6).fill('');return render()}
 if(cmd==='record'&&!trialDemo){
   if(navigator.locks)return navigator.locks.request(storage,()=>{if(tab===3&&!trialDemo)action('commitRecord')}).catch(()=>flash(T('无法保存，请重试','Could not save. Try again.')));
   return action('commitRecord')
 }
 if(cmd==='commitRecord'&&!trialDemo){
   if(!storageWarning)try{entries=getEntries()}catch{storageWarning=true}
   const name=logJob.trim();
   if(!name||entries.some(e=>e.name===name)||entries.length>=200)return $('#logerr').textContent=T('需要唯一编号，最多 200 组','Use a unique ID. Limit 200 pairs.');
   if(log.some(x=>x===''))return;const data=log.map(Number);measure(data);
   entries.push({name,data,date:new Date().toISOString(),setup:JSON.stringify(trialSetup||state)});
   if(!storageWarning)try{localStorage.setItem(storage,JSON.stringify(entries))}catch{storageWarning=true}
   action('clear');flash(storageWarning?T('仅本次有效，请导出','Session only. Export now.'):T('记录已保存','Pair saved'));return
 }
 if(cmd==='logs')return modal(T('实测记录','Field trials'),`<div class="scroll"><table><tr><th>ID</th><th>${T('原流程','Current')}</th><th>Paperfold</th></tr>${entries.map(r=>{const v=measure(r.data);return `<tr><td>${esc(r.name)}</td><td>${fmt(v.base)}</td><td>${fmt(v.run)}</td></tr>`}).join('')}</table></div><p>${T('单位为每 100 件合格品的废纸克数。','Grams discarded per 100 accepted pieces.')}</p>${B('logcsv',T('导出原始记录','Export raw data'),'download','primary') }`);
 if(cmd==='logcsv')return csv('Paperfold-trials',[['batch','time_utc','base_accepted','base_discard_g','base_reprint_sheets','test_accepted','test_discard_g','test_reprint_sheets','job_json'],...entries.map(r=>[r.name,r.date,...r.data,r.setup])]);
 if(cmd==='proof')return proofView();
 if(cmd==='method')return modal(T('计算方法','How it works'),`<p>${T('可印面积扣除四边留白。每件尺寸须含出血，间隔另计。原方案按输入顺序逐行排，首件定行高。','Margins shrink all four sides. Include bleed in the piece dimensions. The gap is separate. Input rows take their height from the first piece.')}</p>
 <p>${T('8 种排序、4 种选位和 4 种分割，共 128 次。先减少用纸，再优先保留最大余料。固定方向的印件在两种方案中都不能旋转。','Eight orders, four placement scores and four split rules make 128 trials. Fewer sheets come first, then larger intact offcuts. Both plans honor orientation locks.')}</p>
 ${linked?'<p>'+T('联合排版先保留最少用纸，再优先满足标签订单、少用余料块和减少首单刀数。','Paired mode keeps the sheet count, then favors more requested labels, fewer offcuts and fewer first-job cuts.')+'</p>':''}<p>${T('面积下限','Area bound')} = ⌈${fmt(plan.area)} / ${fmt((state.width-state.margin*2)*(state.height-state.margin*2))}⌉ = ${plan.lower}. ${T('下限未计间隔。达到下限才能证明张数最少。','The bound ignores gaps. Matching it proves the sheet count is minimal.')}</p><p>${T('利用率按整张原纸计算。节省克数为少用张数乘以原纸面积和克重，不代表实际垃圾减重。','Yield uses the full sheet. Input mass multiplies sheets avoided by sheet area and grammage. Weigh discarded scraps separately.')}</p>`)
}
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-key]')&&tab<2){e.preventDefault();action(tab?'fit':'apply')}});
if(/^#(zh|en)-(press|paired)$/.test(location.hash)){
 tab=1;
 chooseLabels(Pair.press,location.hash.endsWith('-paired'))
}
render();



function proofView(){
 const n=plan[mode].length,v=state.width-2*state.margin,h=state.height-2*state.margin,cap=(n-1)*v*h;
 const proven=n===plan.lower, beaten=n>plan.best.length;
 const scenarios=[[T('当前设置','Current setup'),state],[T('禁止旋转','No rotation'),{...state,turn:false}],[T('无边距、无间隔','No margins or gaps'),{...state,margin:0,gap:0}]];
 modal(T('能再少用一张吗？','Can one more sheet come out?'),`<div class="proof"><small>${mode==='baseline'?T('按行排列','Rows'):T('优化后','Optimized')} · ${n} ${T('张','sheets')}</small>
 <p>${T('印件总面积','Piece area')} <b>${fmt(plan.area)} mm²</b></p>
 <p>${T('少一张时的可用面积','Space on one fewer sheet')} <b>${n-1} × ${v} × ${h} = ${fmt(cap)} mm²</b></p></div>
 <div class="note">${beaten?T('可以。优化方案只需 '+plan.best.length+' 张。','Yes. The optimized plan uses '+plan.best.length+' sheets.'):proven?T('还差 '+fmt(plan.area-cap)+' mm²。即使间隔为零也放不下。',fmt(plan.area-cap)+' mm² short, even before allowing for gaps.'):T('面积允许，形状和间隔可能限制排版。目前没有最优证明。','The area fits, but shapes and gaps may prevent a layout. Minimum not proven.')}</div>
 <div class="scroll"><table><tr><th>${T('条件','Scenario')}</th><th>${T('按行','Rows')}</th><th>${T('优化','Search')}</th><th>${T('下限','Bound')}</th></tr>${scenarios.map(([title,job])=>{let a;try{a=pack(job)}catch{}return `<tr><td>${title}</td>${a?`<td>${a.baseline.length}</td><td>${a.best.length}</td><td>${a.lower}</td>`:`<td colspan="3">${T('印件过大','Cannot fit')}</td>`}</tr>`}).join('')}</table></div><p class="sub">${T('仅试算。设备留边和间隔以实际工艺为准。','Preview only. Check the printer before changing margins or gaps.')}</p>`)
}

