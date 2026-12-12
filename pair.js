/* Compare first-job layouts at the same sheet count, before either job is printed. */
(function(root){
 'use strict';
 const {pack}=root.PaperEngine||require('./engine.js');
 const {reuse}=root.PaperJobs||require('./jobs.js');
 const fields=['w','h','n','rot','mixed','minW','minH','inset'];
 const initial={w:60,h:30,n:36,rot:true,mixed:false,minW:0,minH:0,inset:0};
 const press={w:50,h:25,n:36,rot:true,mixed:true,minW:70,minH:100,inset:3};
 const mixedDemo={...press,w:80,h:40,n:15,mixed:false};
 function clean(row){
   const x=Object.fromEntries(fields.map(k=>[k,row[k]]));
   // Older or hand-written orders can omit these optional feed limits.
   for(const k of ['minW','minH','inset'])if(x[k]===undefined)x[k]=0;
   if(typeof x.rot!=='boolean'||typeof x.mixed!=='boolean')throw Error('labels');
   if(!x.rot)x.mixed=false;
   reuse([],x.w,x.h,0,x.rot,x.n,x);
   return x;
 }
 const fit=(pages,gap,l)=>reuse(pages,l.w,l.h,gap,l.rot,l.n,l);
 const cuts=pages=>pages.reduce((n,p)=>n+p.cuts.length,0);
 const used=r=>r.list.filter(x=>x.labels.length).length;
 function compare(job,target,original=pack(job)){
   const l=clean(target),cache=new Map(),goal=l.n;
   const a=fit(original.best,job.gap,l);
   let candidate=original;
   if(a.items.length<goal){
     // Scanning geometry only avoids creating hundreds of label objects per trial.
     // The fitter fills the highest-capacity remnants first. A job has <= 240
     // free leaves and <= 480 cuts, so the lower ranks can never buy a label.
     const score=pages=>{
       const room=[];
       for(const p of pages)for(const r of p.free){
         const key=r.w*4096+r.h;
         if(!cache.has(key))cache.set(key,fit([{free:[r]}],job.gap,{...l,n:1}).capacity);
         const cap=cache.get(key);
         if(cap)room.push(cap);
       }
       room.sort((x,y)=>y-x);
       let n=0,k=0;
       while(n<goal&&k<room.length)n+=room[k++];
       return Math.min(goal,n)*1000000-k*1000-cuts(pages);
     };
     candidate=pack(job,score);
   }
   const b=fit(candidate.best,job.gap,l);
   const changed=b.items.length>a.items.length;
   if(original.best.length!==candidate.best.length||b.items.length<a.items.length)throw Error('plan');
   return {first:original,second:changed?candidate:original,now:a,after:changed?b:a,gain:b.items.length-a.items.length,
     beforeCuts:cuts(original.best),afterCuts:cuts(changed?candidate.best:original.best),beforeUsed:used(a),afterUsed:used(changed?b:a)};
 }
 root.PaperPair={initial,press,mixedDemo,clean,fit,compare};
 if(typeof module!=='undefined')module.exports=root.PaperPair;
})(globalThis);
