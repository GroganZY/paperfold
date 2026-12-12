/* Standalone shop tickets. One physical sheet can occupy several A4 pages. */
(function (root) {
  'use strict';
  const colors = ['#166354','#f5b571','#a9dacf','#f9da87','#a2bbdc','#ccb7db','#b3ca87','#dfac9d','#aabcc9','#e6d5b1'];
  const rows = 18, capacity = rows * 2;
  const brand = '<svg aria-hidden="true" viewBox="0 0 36 36"><path fill="#075447" d="M2 2h20v22H2zm0 25h20l-9 8H2zm23-25h9v22h-9z"/><path fill="#e7793f" d="M25 27h9v8H16z"/></svg>';
  const letter = index => String.fromCharCode(65 + index);
  const part = p => letter(p.kind) + (p.i+1) + (p.rot ? '*' : '');
  function labelSize(p,w,h) {
    const vertical = p.h > p.w*1.35;
    return Math.min(Math.max(w,h)/17,(vertical?p.w:p.h)*.65,(vertical?p.h:p.w)/(part(p).length*.79));
  }
  const escape = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function number(v, min = 0, max = 3000) {
    if (!Number.isInteger(v) || v < min || v > max) throw new RangeError('Invalid job geometry');
    return v;
  }

  // Give loose printed pages a stable plan identifier, including the cut order.
  function reference(data) {
    let h = 2166136261;
    for (const c of JSON.stringify(data)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
  }
  function diagram(pieces, w, h, m, caption) {
    const box = `<rect width="${w}" height="${h}" fill="white"/>
      <rect x="${m}" y="${m}" width="${w-2*m}" height="${h-2*m}" fill="#f0f3ee" stroke="#657c75" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/>`;
    const parts = pieces.map(p => {
      const {x,y,w:a,h:b,kind,i,rot} = p;
      [x,y,a,b].forEach(v => number(v));
      number(kind,0,9); number(i,0,119);
      const id = part(p);
      const vertical = b > a * 1.35;
      const size = labelSize(p,w,h);
      return `<g><title>${id} · ${a} × ${b} mm · x ${x}, y ${y}</title>
        <rect x="${x}" y="${y}" width="${a}" height="${b}" fill="${colors[kind]}" stroke="#2c423c" stroke-width="${Math.min(a/20,b/20,Math.max(w,h)/850)}"/>
        <text transform="translate(${x+a/2},${y+b/2}) rotate(${vertical?-90:0})" text-anchor="middle" dy=".34em" fill="${kind?'#162f29':'#fff'}" font-size="${size}" font-weight="700">${id}</text></g>`;
    }).join('');
    return `<svg role="img" aria-label="${caption}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${box}${parts}<rect width="${w}" height="${h}" fill="none" stroke="#162f29" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }

  // Use the actual fitted labels, not a capacity estimate. The final offcut
  // can be partially filled or use a single direction despite a mixed grid.
  function readFollowUp({labels,fit},sheets) {
    const {w,h,n,minW=0,minH=0,inset=0} = labels;
    number(w,1); number(h,1); number(n,1,500);
    [minW,minH,inset].forEach(v=>number(v));
    const used = fit.list.filter(r=>r.labels.length).sort((a,b)=>a.s-b.s || a.j-b.j);
    const seen = new Set(), kept = new Set();
    for (const r of used) {
      const s = number(r.s,0,sheets.length-1), j = number(r.j);
      const stock = sheets[s].free[j], key = s+','+j;
      if (!stock || kept.has(key) || ['x','y','w','h'].some(k=>number(r[k])!==stock[k]) ||
          r.w<minW || r.h<minH || r.blocked) throw Error('Offcut does not match the selected layout');
      kept.add(key);
      for (const z of r.labels) {
        const id = number(z.id,1,n), item = fit.items[id-1];
        if (!item || seen.has(id) || ['s','j','id','x','y','w','h'].some(k=>number(z[k])!==item[k]) ||
            z.s!==s || z.j!==j || z.x<r.x+inset || z.y<r.y+inset ||
            z.x+z.w>r.x+r.w-inset || z.y+z.h>r.y+r.h-inset ||
            !(z.w===w && z.h===h || labels.rot && z.w===h && z.h===w)) throw Error('Invalid label placement');
        seen.add(id);
      }
    }
    if (seen.size!==fit.items.length) throw Error('Missing labels');
    return {used,w,h,n,minW,minH,inset,count:seen.size};
  }

  function offcutCard(r,job,w,h,t,source) {
    const s = r.s+1, id = 'R'+(r.j+1), a = r.w, b = r.h, m = job.inset;
    const sheet = t(`原纸第 ${s} 张`,`Sheet ${s}`);
    const title = `${sheet} · ${id}`;
    const where = `<svg role="img" aria-label="${title}" viewBox="0 0 ${w} ${h}">
       <rect width="${w}" height="${h}" fill="#e9ede7" stroke="#162f29" stroke-width="2" vector-effect="non-scaling-stroke"/>
       <path d="M0 ${r.y} H${r.x} V0" fill="none" stroke-dasharray="3 2" stroke="#45675b" vector-effect="non-scaling-stroke"/>
       <rect x="${r.x}" y="${r.y}" width="${a}" height="${b}" fill="#166354" stroke="#0b6152" vector-effect="non-scaling-stroke"/></svg>`;
    const tags = r.labels.map(z=>{
      const rot = z.w!==job.w, x = z.x-r.x, y = z.y-r.y;
      const text = String(z.id)+(rot?'*':'');
      const tall = z.h>z.w*1.3;
      const fs = Math.min((tall?z.w:z.h)*.55,(tall?z.h:z.w)/(text.length*.82),Math.max(a,b)/16);
      return `<g data-label="${z.id},${s},${id},${z.x},${z.y},${z.w},${z.h},${rot?90:0}">
        <title>#${text} · ${id} x ${x}, y ${y} · ${z.w} × ${z.h} mm</title>
        <rect x="${x}" y="${y}" width="${z.w}" height="${z.h}" fill="${rot?'#f5b571':'#166354'}" stroke="#fff" stroke-width="${Math.min(z.w/10,z.h/10,Math.max(a,b)/420)}"/>
        <text transform="translate(${x+z.w/2},${y+z.h/2}) rotate(${tall?-90:0})" dy=".34em" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${rot?'#162f29':'#fff'}">${text}</text></g>`;
    }).join('');
    const layout = `<svg role="img" aria-label="${title} · ${r.labels.length} ${t('枚标签','labels')}" viewBox="0 0 ${a} ${b}">
        <rect width="${a}" height="${b}" fill="#e9ede7" stroke="#162f29" stroke-width="2" vector-effect="non-scaling-stroke"/>
        <rect x="${m}" y="${m}" width="${a-2*m}" height="${b-2*m}" fill="white" stroke="#647e74" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/>${tags}</svg>`;
    const zones = [false,true].map(rot=>{
      const group = r.labels.filter(z=>(z.w!==job.w)===rot);
      if (!group.length) return '';
      const first = group[0], last = group[group.length-1];
      const span = first===last ? '#'+first.id : `#${first.id}–${last.id}`;
      const cols = group.filter(z=>z.y===first.y).length;
      return `<div><em style="border-color:${rot?'#d9863d':'#166354'}">${rot?'90° *':'0°'} · ${span}</em>
        <div>${t('起点','Start')} x ${first.x-r.x}, y ${first.y-r.y}</div>
        <div>${group.length} ${t('枚','pcs')} · ${cols} ${t('列','cols')}</div></div>`;
    }).join('');
    return `<section class="keep" data-keep="${s},${id},${r.x},${r.y},${a},${b}">
      <div class="sub"><h2><i></i> ${title} · ${a} × ${b} mm</h2><b>${t('原纸坐标','Sheet position')} x ${r.x}, y ${r.y} mm</b></div>
      <div class="previews"><figure>${where}<figcaption>${t('主单第 '+source+' 页','Main p. '+source)} · ${t('保留','Keep')} ${id}</figcaption></figure>
      <figure>${layout}<figcaption>${id} · ${t('可用','Usable')} ${a-2*m} × ${b-2*m} mm</figcaption></figure>
      <div class="zones"><b>${t('本块标签','Labels here')} · ${r.labels.length}</b>${zones}</div></div>
    </section>`;
  }

  function make({state, plan, mode = 'best', en = false, title, followUp}) {
    const t = (zh, english) => en ? english : zh;
    const {width:w,height:h,margin:m,gap,gsm,orders} = state;
    [w,h,m,gap].forEach(v => number(v));
    if (mode !== 'baseline' && mode !== 'best') throw new Error('Unknown plan');
    const sheets = plan[mode];
    if (!Array.isArray(sheets) || !sheets.length) throw new Error('Missing sheets');
    const name = escape(Array.from(String(title || t('自定工单','Custom job')).replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim()).slice(0,60).join(''));
    const strategy = mode === 'best' ? t('优化后','Optimized') : t('按行','Rows');
    const next = followUp ? readFollowUp(followUp,sheets) : null;
    const identity = [mode,w,h,m,gap,gsm,orders,sheets.map(p=>[p.placed,p.cuts])];
    if (next) identity.push(followUp.labels,followUp.fit.items);
    const ref = reference(identity);
    const pages = [];
    const count = sheets.reduce((n,p) => n+p.placed.length,0);
    const total = sheets.reduce((n,p) => n+p.cuts.length,0);
    const stock = `${w} × ${h} mm${gsm == null ? '' : ' · '+number(gsm,1,9999)+' g/m²'}`;
    const print = t('打印或另存 PDF','Print or save PDF');
    const tip = t('A4 纵向，关闭浏览器页眉页脚。图示仅供核对，请勿按图量取尺寸。','A4 portrait. Turn off browser headers and footers. Use the dimensions, never measure the sketch.');
    const cutPages = p => Math.max(1,Math.ceil(p.cuts.length/capacity));
    // Print a readable lookup when a multi-piece layout needs sub-2mm labels.
    const small = p => p.placed.length>1 && p.placed.some(r=>labelSize(r,w,h)*Math.min(86/w,61/h)<2);
    const pageCount = p => cutPages(p) + (small(p) ? Math.ceil(p.placed.length/capacity) : 0);
    const extra = next ? Math.max(1,Math.ceil(next.used.length/2)) : 0;
    const pageTotal = sheets.reduce((n,p) => n+pageCount(p),0)+extra;
    const units = n => t('件',n===1?'pc':'pcs');

    function register(parts) {
      if (!parts.length) return '';
      const body = parts.map(r=>`<tr data-piece="${part(r)}"><td><b>${part(r)}</b></td><td>${r.x}</td><td>${r.y}</td><td>${r.w} × ${r.h}</td></tr>`).join('');
      return `<table><thead><tr><th>${t('编号','ID')}</th><th>x</th><th>y</th><th>${t('宽 × 高','W × H')}</th></tr></thead><tbody>${body}</tbody></table>`;
    }

    function table(cuts, sheet, offset) {
      if (!cuts.length) return '';
      const lines = cuts.map(({axis,at,from,to},i) => {
        if (axis !== 'x' && axis !== 'y') throw new Error('Unknown cut axis');
        [at,from,to].forEach(v => number(v));
        const n = offset+i+1;
        return `<tr data-cut="${sheet},${n},${axis},${at},${from},${to}"><td>${n}</td><td><b>${axis} = ${at}</b></td><td>${axis==='x'?'y':'x'} ${from} → ${to}</td><td><i></i></td></tr>`;
      }).join('');
      return `<table class="cuts"><thead><tr><th>#</th><th>${t('定位','Position')}</th><th>${t('切线起止','Span')}</th><th>✓</th></tr></thead><tbody>${lines}</tbody></table>`;
    }

    const firstPage = [];
    sheets.forEach((p,index) => {
      firstPage.push(pages.length+1);
      const sheet = index+1, length = p.cuts.length;
      const label = t(`第 ${sheet} / ${sheets.length} 张`,`Sheet ${sheet} / ${sheets.length}`);
      const map = diagram(p.placed,w,h,m,label);
      const items = orders.map(({w,h},kind) => {
        const group = p.placed.filter(r => r.kind===kind);
        if (!group.length) return '';
        return `<tr><td><em style="border-color:${colors[kind]}">${letter(kind)}</em></td><td>${number(w)} × ${number(h)}</td><td>${group.length}</td><td>${group.filter(r=>r.rot).length}</td></tr>`;
      }).join('');
      for (let k=0; k<pageCount(p); k++) {
        const isIndex = k>=cutPages(p);
        const n = isIndex ? p.placed.length : length;
        const start = (isIndex ? k-cutPages(p) : k)*capacity, end = Math.min(start+capacity,n);
        const span = n ? `${start+1}–${end} / ${n}` : '0';
        const trim = m ? t(`先去四边，各 ${m} mm`,`Trim ${m} mm from each edge first`) : t('无需去边','No edge trim');
        const note = isIndex ? t('仅供定位核对','Reference only') : k ? t('接上页，不重复去边','Continue without re-trimming') : trim;
        const instruction = isIndex ? t('列出每件成品左上角坐标和放置后的宽高。','Each row gives the top left corner and dimensions of one piece as placed.') :
          length ? t('按编号先左栏后右栏。x 为竖切，y 为横切。','Follow the numbers, left column first. x = vertical cut, y = horizontal cut.') : t('本张已达成品尺寸，无需另切。','This sheet is already at finished size after any edge trim.');
        const split = end-start<=8 ? end : start+Math.ceil((end-start)/2);
        const columns = isIndex ? register(p.placed.slice(start,split))+register(p.placed.slice(split,end)) :
          table(p.cuts.slice(start,split),sheet,start)+table(p.cuts.slice(split,end),sheet,split);
        const indexHint = !isIndex && small(p) ? t(` · 坐标索引见第 ${pages.length+cutPages(p)-k+1} 页`,` · Index p. ${pages.length+cutPages(p)-k+1}`) : '';
        pages.push(`<article class="page" data-sheet="${sheet}">
          <header><strong>${brand} Paperfold</strong><b>${strategy} · ${ref}</b></header>
          <h1>${name}</h1>
          <div class="stats"><b>${t('整单','Job')} · ${sheets.length} ${t('张',sheets.length===1?'sheet':'sheets')} / ${count} ${units(count)}</b><b>${total} ${t('刀，不含去边',total===1?'cut after trim':'cuts after trim')}</b><b>${t('* 旋转 90°','* Rotated 90°')}</b></div>
          <div class="stock">${stock} · ${t('去边','Trim')} ${m} mm · ${t('间隔','Gap')} ${gap} mm · ${t('可用','Usable')} ${w-2*m} × ${h-2*m} mm</div>
          <div class="sub"><h2>${label} · ${p.placed.length} ${units(p.placed.length)}${p.placed.length===1?' · '+part(p.placed[0]):''}</h2><b>${note}</b></div>
          <div class="layout"><figure>${map}</figure>
            <table class="spec"><thead><tr><th>${t('编号','ID')}</th><th>${t('原规格','Size')} (mm)</th><th>${t('数量','Qty')}</th><th>90° *</th></tr></thead><tbody>${items}</tbody></table></div>
          <div class="origin">${t('原点在原纸左上角。x 向右，y 向下。去边后仍沿用原坐标。','Origin at the original top left. x increases right, y down. Keep the original coordinates after trimming.')}</div>
          <div class="sub"><h2>${isIndex?t('印件坐标','Piece index'):t('裁切顺序','Cut order')} · ${span}</h2><b>mm${indexHint}</b></div>
          <p>${instruction}</p>
          <div class="columns">${columns}</div>
          <footer><span>${tip}</span><b>${t('页','Page')} ${pages.length+1} / ${pageTotal}</b></footer>
        </article>`);
      }
    });
    for (let k=0; k<extra; k++) {
      const {used,minW,minH,inset,n,count:done} = next;
      const cards = used.slice(k*2,k*2+2).map(r=>offcutCard(r,next,w,h,t,firstPage[r.s])).join('');
      pages.push(`<article class="page follow" data-appendix="${k+1}">
        <header><strong>${brand} Paperfold</strong><b>${strategy} · ${ref}</b></header>
        <h1>${name}</h1>
        <div class="stats"><b>${t('余料标签','Offcut labels')} · ${done} / ${n}</b><b>${t('仍需补印','Still needed')} · ${n-done}</b><b>${t('须保留余料','Offcuts to keep')} · ${used.length}</b></div>
        <div class="stock">${t('标签','Label')} ${next.w} × ${next.h} mm · ${t('间隔','Gap')} ${gap} mm · ${t('最小进纸','Minimum feed')} ${minW} × ${minH} mm · ${t('四边留白','Inset per edge')} ${inset} mm</div>
        <p>${t('先核对原纸左上角坐标，按图保留余料并标记上边。按原方向进纸，勿旋转余料。','Before cutting, mark the top edge of each offcut. Keep the pieces shown and feed them without turning.')}${minW&&minH?'':t(' 进纸下限为 0 表示该方向未设限制。',' A zero feed limit means unrestricted.')}</p>
        <p>${t('原纸坐标和余料起点分别从各自左上角算起，单位 mm，向右为 x，向下为 y。','Measure sheet positions from the sheet’s top left and label starts from the offcut’s top left. x runs right, y down, in mm.')}</p>
        ${cards||`<p>${t('当前规格下没有可用余料，请另备纸张。','No offcut fits. Use separate stock for this label order.')}</p>`}
        <div class="origin">${t('绿色为原方向，橙色 * 为标签旋转 90°。每区按编号从左到右、逐行向下。主单刀次不含标签裁切。','Green = upright. Orange * = rotated 90°. Fill each zone by ID, left to right, then down. Main cut counts exclude label cuts.')}</div>
        <footer><span>${tip}</span><b>${t('页','Page')} ${pages.length+1} / ${pageTotal}</b></footer>
      </article>`);
    }
    return `<!doctype html><html lang="${en?'en':'zh-CN'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Paperfold · ${name} · ${strategy}</title><style>${style}${next?followStyle:''}</style></head><body><nav><span>${tip}</span><button type="button" onclick="window.print()">${print}</button></nav><main>${pages.join('')}</main></body></html>`;
  }
  const followStyle = `
    .previews{display:grid;grid-template-columns:1fr 1.75fr 1.03fr;align-items:center;gap:3mm}
    .keep{break-inside:avoid}.keep svg{height:63mm}.keep h2 i{margin-right:3px;vertical-align:.04em}
    .keep figcaption{text-align:center;color:#31544a;font-size:.95em;margin-top:4px}
    .zones>div{margin-top:4mm}.zones{line-height:1.5}.follow .origin{border-top:1px solid #d8dfd7;margin-top:3mm}
    @media screen and (max-width:680px){.previews{grid-template-columns:1fr}.keep svg{height:54mm}.zones>div{margin-top:1mm}}
  `;
  const style = `
    @page{size:A4 portrait;margin:11mm 12mm}
    *{box-sizing:border-box}body{margin:0;background:#eff2ec;color:#162f29;font:14px/1.35 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
    nav,.page{max-width:820px;margin:16px auto;padding:28px;background:white;border:1px solid #d8dfd7;border-radius:9px}
    nav,header,footer,.stats,.sub{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
    nav{padding:14px 22px;font-size:12px}button{border:0;border-radius:8px;background:#0b6152;color:white;padding:12px 17px;font-weight:700;cursor:pointer}
    header{border-bottom:2px solid #162f29;padding-bottom:6px;color:#0b6152}strong{font-size:1.4em}header svg{display:inline-block;width:1.1em;height:1.1em;vertical-align:-.2em}
    h1{margin:8px 0;font-size:1.55em;line-height:1.2;overflow-wrap:anywhere}
    h2{margin:0;font-size:1.23em}.stats{background:#f0f3ee;padding:6px 8px;border-left:3px solid #0b6152}
    .stock,p{margin:5px 0}.layout,.columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5mm;align-items:start}
    .sub{margin-top:10px;border-top:1px solid #899e94;padding:7px 0 5px}.sub>b{color:#0b6152}
    figure{margin:0;background:#fafbf8;padding:6px}svg{display:block;width:100%;height:61mm}
    table{border-collapse:collapse;width:100%;text-align:left;white-space:nowrap}
    th,td{padding:0 5px;border-bottom:1px solid #d8dfd7;height:6.2mm}th{color:#0b6152;background:#f0f3ee}
    .cuts th:last-child,.cuts td:last-child{text-align:right}.cuts th:first-child,.cuts td:first-child{color:#586d65}
    em{font-weight:bold;font-style:normal;padding-left:5px;border-left:4px solid}
    i{display:inline-block;width:3mm;height:3mm;border:1px solid #657c75;vertical-align:middle}
    .origin{margin-top:6px;padding:5px 0;color:#31544a}p{margin-top:0}
    footer{margin-top:16px;padding-top:7px;border-top:1px solid #899e94;color:#465f58;font-size:.88em}footer span{flex:1}footer b{white-space:nowrap}
    @media screen and (max-width:680px){.layout,.columns{grid-template-columns:1fr}nav,.page{margin:8px;padding:12px}.stats{align-items:start}body{font-size:13px}td,th{padding:0 3px}}
    @media print{body{font-size:9pt;background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}nav{display:none}.page{display:flex;flex-direction:column;margin:0;padding:0;border:0;max-width:none;min-height:271mm;break-after:page}.page:last-child{break-after:auto}footer{margin-top:auto}tr{break-inside:avoid}}
  `;
  const api = Object.freeze({make});
  root.PaperTicket = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
