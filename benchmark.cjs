// All data are artificial. No imported orders or hard-coded outcomes.
const {pack}=require('./engine.js'), {examples,reuse,measure}=require('./jobs.js');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let seed=20261213;
const rnd=n=>(seed=seed*16807%2147483647)%n;
const permutations=a=>a.length?a.flatMap((x,i)=>permutations(a.filter((_,j)=>j!==i)).map(t=>[x,...t])):[[]];
const pick=arr=>arr[rnd(arr.length)];
const jobs=Array.from({length:100},(_,i)=>({
 width:297,height:420,margin:10,gap:2,turn:i%5!==0,
 orders:Array.from({length:2+rnd(4)},()=>({w:pick([40,54,70,90,105,120,148,180]),h:pick([35,48,54,70,90,105,148,210]),n:2+rnd(10),lock:rnd(6)===0}))
}));
const report={seed:20261213,rows:0,tallFirst:0,search:0,wins:0,ties:0,sortedWins:0,sortedTies:0,losses:0,lower:0};
let rows=['id,input_rows,tall_first_rows,search,area_bound,labels_fitted_of_50'];
for (const [i,job] of jobs.entries()){
 const a=pack(job);
 const t=pack({...job,orders:job.orders.slice().sort((x,y)=>y.h-x.h)}).baseline.length;
 const b=a.baseline.length,p=a.best.length;
 assert(p<=b&&p>=a.lower);
 report.rows+=b;report.search+=p;report.tallFirst+=t;
 report[p===b?'ties':'wins']++;
 report[p<t?'sortedWins':p===t?'sortedTies':'losses']++;
 if(a.lower===p)report.lower++;
 const labels=reuse(a.best,60,30,2,true,50);
 assert(labels.items.length<=50);
 for(const r of labels.list)for(const [k,z] of r.labels.entries()){
    assert(z.x>=r.x&&z.y>=r.y&&z.x+z.w<=r.x+r.w&&z.y+z.h<=r.y+r.h);
    for(const v of r.labels.slice(0,k))assert(z.x+z.w+2<=v.x||v.x+v.w+2<=z.x||z.y+z.h+2<=v.y||v.y+v.h+2<=z.y);
 }
 rows.push([i+1,b,t,p,a.lower,labels.items.length].join(','));
}
assert(measure([80,32,1,100,30,2]).delta===10);
assert(measure([100,30,0,100,40,0]).delta===-10);
assert.throws(()=>measure([0,2,0,1,3,0]));
assert.throws(()=>reuse([],0,1,1,true,10));
const permutations23=permutations(examples[0].orders).map(orders=>{const a=pack({...examples[0],orders});return [a.baseline.length,a.best.length]});
const files={'orders.json':JSON.stringify(jobs,null,2),'results.csv':rows.join('\n'),'summary.js':'globalThis.PaperStudy = '+JSON.stringify({...report,permutations23})+';'};
for(const [name,s] of Object.entries(files)){
 const f=path.join(__dirname,name);
 if(process.argv.includes('--write'))fs.writeFileSync(f,s+'\n');
 else assert.equal(fs.readFileSync(f,'utf8').replaceAll('\r',''),s+'\n');
}
console.log(report,permutations23);
for(const j of examples){
 const a=pack(j),r=reuse(a.best,60,30,j.gap,true,50);
 console.log(a.baseline.length,a.best.length,a.lower,r.capacity,r.list.filter(x=>x.labels.length).map(x=>[x.s+1,x.w,x.h,x.labels.length]),a.best.map(x=>x.cuts.length));
}
