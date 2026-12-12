'use strict';
const assert = require('node:assert/strict');
const {pack} = require('./engine.js');
const {examples} = require('./jobs.js');
const ticket = require('./ticket.js');
const pair = require('./pair.js');
const single = {width:210,height:297,margin:5,gap:2,turn:false,orders:[{w:200,h:287,n:1}]};
const tiny = {width:3000,height:3000,margin:200,gap:50,turn:true,gsm:600,orders:Array.from({length:10},(_,i)=>({w:i+1,h:i+2,n:12}))};
const narrow = {width:20,height:3000,margin:0,gap:0,turn:true,orders:[{w:3000,h:20,n:120}]};
const many = {width:3000,height:3000,margin:0,gap:0,turn:false,orders:[{w:2000,h:3000,n:120}]};
const custom = {...pair.press,w:1000,h:3000,n:500,minW:1000,minH:3000,inset:0};
const dense = {...pair.press,w:1,h:1,n:500,minW:0,minH:0,inset:0};

function checkAppendix(state,labels,plan,fit,en) {
  const base = {state,plan,en};
  const html = ticket.make({...base,followUp:{labels,fit}});
  const original = ticket.make(base);
  assert.equal(original,ticket.make({...base,followUp:null}));
  assert.ok(!original.includes('data-appendix='));
  assert.deepEqual(html.match(/data-cut="[^"]+"/g),original.match(/data-cut="[^"]+"/g));
  assert.ok(html.includes(en?'Main cut counts exclude label cuts':'主单刀次不含标签裁切'));
  assert.ok(html.includes(en?'Inset per edge '+labels.inset:'四边留白 '+labels.inset));
  assert.ok(html.includes(en?'Still needed · '+(labels.n-fit.items.length):'仍需补印 · '+(labels.n-fit.items.length)));
  const kept = fit.list.filter(r=>r.labels.length).map(r=>[r.s+1,'R'+(r.j+1),r.x,r.y,r.w,r.h].join(',')).sort();
  const items = fit.items.map(z=>[z.id,z.s+1,'R'+(z.j+1),z.x,z.y,z.w,z.h,z.w===labels.w?0:90].join(',')).sort();
  assert.deepEqual(Array.from(html.matchAll(/data-keep="([^"]+)"/g),m=>m[1]).sort(),kept);
  assert.deepEqual(Array.from(html.matchAll(/data-label="([^"]+)"/g),m=>m[1]).sort(),items);
  const pages = [...html.matchAll(/data-appendix="(\d+)">([\s\S]*?)<\/article>/g)];
  assert.equal(pages.length,Math.max(1,Math.ceil(kept.length/2)));
  for (const [,number,page] of pages) {
    assert.equal((page.match(/data-keep=/g)||[]).length,Math.min(2,kept.length-2*(number-1)));
    assert.ok(!page.includes('data-cut='));
  }
}

function run() {
  let jobs=0;
  for (const state of [...examples,single,tiny,narrow]) {
    const plan = pack(state);
    for (const mode of ['best','baseline']) {
      for (const en of [true,false]) {
        const html = ticket.make({state,plan,mode,en,title:'<img src=x onerror="alert()"> & </title>'});
        assert.ok(html.includes('&lt;img src=x onerror=&quot;alert()&quot;&gt; &amp; &lt;/title&gt;'));
        assert.doesNotMatch(html,/<script|<img|<link|<iframe|@import|url\(/i);
        assert.ok(html.includes('window.print()'));
        assert.ok(html.includes(en?'Print or save PDF':'打印或另存 PDF'));
        assert.ok(html.includes(mode==='best'?(en?'Optimized':'优化后'):(en?'Rows':'按行')));
        const expected = plan[mode].flatMap((p,k) => p.cuts.map((c,i) => [k+1,i+1,c.axis,c.at,c.from,c.to].join(',')));
        const actual = Array.from(html.matchAll(/data-cut="([^"]+)"/g),m=>m[1]);
        assert.deepEqual(actual,expected);
        const pages = [...html.matchAll(/<article class="page" data-sheet="(\d+)">([\s\S]*?)<\/article>/g)];
        const cutPages = pages.filter(([,sheet,page])=>!page.includes('data-piece='));
        assert.equal(cutPages.length,plan[mode].reduce((n,p)=>n+Math.max(1,Math.ceil(p.cuts.length/36)),0));
        if (state===tiny) assert.equal((html.match(/data-piece=/g)||[]).length,120);
        for (const [,sheet,page] of pages) {
          assert.ok((page.match(/data-cut=/g)||[]).length<=36);
          const partList = plan[mode][+sheet-1].placed.map(r => String.fromCharCode(65+r.kind)+(r.i+1)+(r.rot?'*':''));
          assert.deepEqual(Array.from(page.matchAll(/<text [^>]+>([^<]+)<\/text>/g),m=>m[1]),partList);
        }
        if (state===single) {
          assert.equal(actual.length,0);
          assert.ok(html.includes(en?'already at finished size':'无需另切'));
        }
        if (state===tiny) assert.ok(pages.length>5);
        if (state===narrow) assert.equal(pages.length,120);
        jobs++;
      }
    }
  }
  const plan = pack(examples[0]);
  assert.throws(()=>ticket.make({state:examples[0],plan,mode:'__proto__'}));
  plan.best[0].placed[0].x = '0" onload="bad';
  assert.throws(()=>ticket.make({state:examples[0],plan}));
  console.log(`Paperfold · ${jobs} ticket variants checked, including every part and cut.`);
  let variants=0;
  for (const [state,labels] of [[examples[0],pair.press],[examples[1],pair.press],[examples[2],pair.press],[many,custom],[examples[0],dense]]) {
    const best = pack(state);
    const {second,after} = state===many || labels===dense ? {second:best,after:pair.fit(best.best,state.gap,labels)} : pair.compare(state,labels,best);
    if (labels===dense) assert.equal(after.items.length,500);
    if (state===many) assert.equal(after.items.length,120);
    if (state===examples[0] && labels===pair.press) {
      assert.ok(after.list.some(r=>r.mixed));
      const stale = JSON.parse(JSON.stringify(after));
      stale.list.find(r=>r.labels.length).x++;
      assert.throws(()=>ticket.make({state,plan:second,followUp:{labels,fit:stale}}));
      assert.throws(()=>ticket.make({state,plan:second,followUp:{labels:{...labels,minW:'<img>'},fit:after}}));
    }
    for(const en of [true,false]) {
      checkAppendix(state,labels,second,after,en);
      variants++;
    }
  }
  console.log(`Paperfold · ${variants} label appendices checked, including 500 labels and 120 retained offcuts.`);
}
if (require.main===module) run();
module.exports = {single,tiny,narrow,many,custom,dense};
