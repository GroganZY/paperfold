const $=s=>document.querySelector(s),app=$('#app'),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let en=location.hash==='#en',flashTimer;
const T=(a,b)=>en?b:a,I=name=>{if(!(name in icons))throw Error('Unknown icon '+name);return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24">'+icons[name]+'</svg>'};
const B=(act,title,ic='',cls='',extra='')=>`<button type="button" data-act="${esc(act)}" class="${cls}" ${extra}>${ic?I(ic):''}${title}</button>`;
const square=(a,t,i)=>B(a,'',i,'flat square',`title="${esc(t)}" aria-label="${esc(t)}"`);
function flash(s){const f=$('#flash');f.innerText=s;f.classList.add('on');clearTimeout(flashTimer);flashTimer=setTimeout(()=>f.classList.remove('on'),3100)}
function download(name,s,type='text/plain'){let url=URL.createObjectURL(new Blob([s],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),15000)}
function csv(name,rows){download(name+'.csv','\ufeff'+rows.map(r=>r.map(v=>{let s=String(v);return '"'+(/^\s*[=+@-]/.test(s)&&typeof v==='string'?"'":'')+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
function topBar(name,logo,tag,tools=''){
 document.documentElement.lang=en?'en':'zh-Hans';
 return `<header><div class="wrap"><div class="brand">${logo}${name}</div><div class="tag">${tag}</div><div class="tools">${B('lang',T('EN','中文'),'languages','flat')}${tools}</div></div></header>`;
}
function modal(title,body){
 document.querySelector('dialog')?.remove();
 const d=document.createElement('dialog');d.setAttribute('aria-labelledby','dialogTitle');d.innerHTML=`<div class="dialog"><div class="bar"><h2 id="dialogTitle">${title}</h2>${square('close',T('关闭','Close'),'x')}</div>${body}<p class="err" role="alert" id="problem"></p></div>`;
 document.body.append(d);d.onclose=()=>d.remove();d.showModal()
}
function finish(){$('dialog')?.close()}
document.addEventListener('click',e=>{let n=e.target.closest('[data-act]');if(!n)return;const [cmd,arg]=n.dataset.act.split(':');if(cmd==='close')return finish();if(cmd==='lang'){en=!en;render();return}try{action(cmd,arg,n)}catch(err){if($('#problem'))$('#problem').innerText=err.message;else flash(err.message);console.error(err)}});

