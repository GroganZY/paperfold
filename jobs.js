// Repeatable examples, not print-shop data.
(function(root){
 const examples=[
 {width:297,height:420,margin:10,gap:2,turn:true,gsm:120,orders:[{w:148,h:105,n:8},{w:90,h:54,n:12},{w:70,h:210,n:3}]},
 {width:210,height:297,margin:8,gap:2,turn:true,gsm:160,orders:[{w:85,h:55,n:20},{w:50,h:42,n:14},{w:40,h:95,n:5,lock:true}]},
 {width:210,height:297,margin:5,gap:2,turn:true,gsm:90,orders:[{w:98,h:140,n:8}]}
 ];
 // A grid reserves one gap between neighbours, never at its outside edges.
 function grid(width,height,w,h,gap){
   const cols=Math.floor((width+gap)/(w+gap));
   const rows=Math.floor((height+gap)/(h+gap));
   return {w,h,cols,rows,fit:cols*rows};
 }

 // Compare two perpendicular rectangular grids joined by one full cut.
 // In padded coordinates a strip costs label size + gap, with one extra
 // gap available at the edge. Enumerate only the wider strip's count.
 function twoZones(width,height,w,h,gap,uniform){
   const maxByArea=Math.floor(((width+gap)*(height+gap))/((w+gap)*(h+gap)));
   if(w===h||uniform.fit>=maxByArea)return uniform;
   let fit=uniform.fit, axis=null, normal=0, rotated=0;
   for(const direction of ['x','y']){
     const vertical=direction==='x';
     const space=(vertical?width:height)+gap;
     const across=(vertical?height:width)+gap;
     const a=(vertical?w:h)+gap, b=(vertical?h:w)+gap;
     if(space<a+b||across<Math.max(a,b))continue;
     const aYield=Math.floor(across/b), bYield=Math.floor(across/a);
     const wide=Math.max(a,b), narrow=Math.min(a,b);
     for(let k=1;k*wide+narrow<=space;k++){
       const rest=Math.floor((space-k*wide)/narrow);
       const na=a>b?k:rest, nb=a>b?rest:k;
       const total=na*aYield+nb*bYield;
       if(total<=fit)continue;
       fit=total;axis=direction;normal=na;rotated=nb;
       if(fit===maxByArea)break;
     }
     if(fit===maxByArea)break;
   }
   if(!axis)return uniform;
   const vertical=axis==='x', span=normal*((vertical?w:h)+gap);
   const first=grid(vertical?span-gap:width,vertical?height:span-gap,w,h,gap);
   const second=grid(vertical?width-span:width,vertical?height:height-span,h,w,gap);
   // The second zone begins after the full gutter. Offsets use the
   // printable top left of this offcut as their local origin.
   if((vertical?second.cols:second.rows)!==rotated)throw Error('labels');
   return {fit,axis,zones:[
     {...first,dx:0,dy:0},
     {...second,dx:vertical?span:0,dy:vertical?0:span}
   ]};
 }

 // Coordinates always refer to the original physical sheet. The offcut's
 // feed direction is fixed even when its printed labels may rotate.
 function reuse(pages,w,h,gap,turn,n,options={}){
   if(![w,h,n,gap].every(Number.isInteger)||w<1||h<1||w>3000||h>3000||n<1||n>500||gap<0||gap>50)throw Error('labels');
   if(!options||typeof options!=='object'||Array.isArray(options))throw Error('labels');
   const {minW=0,minH=0,inset=0,mixed=false}=options;
   if(![minW,minH,inset].every(v=>Number.isInteger(v)&&v>=0&&v<=3000)||typeof mixed!=='boolean')throw Error('labels');
   const fallback=new Map();
   const list=pages.flatMap((p,s)=>p.free.map((r,j)=>{
     const blocked=r.w<minW||r.h<minH;
     const width=blocked?0:Math.max(0,r.w-2*inset);
     const height=blocked?0:Math.max(0,r.h-2*inset);
     const a=grid(width,height,w,h,gap),b=grid(width,height,h,w,gap);
     const uniform=turn&&b.fit>a.fit?b:a;
     const best=turn&&mixed?twoZones(width,height,w,h,gap,uniform):uniform;
     const page={...r,s,j,grid:best,blocked,mixed:false,labels:[]};
     if(best!==uniform)fallback.set(page,uniform);
     return page;
   })).sort((a,b)=>b.grid.fit-a.grid.fit||b.w*b.h-a.w*a.h);
   const items=[];
   let capacity=0;
   for(const r of list){
     capacity+=r.grid.fit;
     if(items.length===n||!r.grid.fit)continue;
     // Avoid an unnecessary split if the last requested labels all fit
     // in a single orientation. Keep the capacity for a future larger job.
     const uniform=fallback.get(r)||r.grid;
     r.mixed=!!r.grid.zones && n-items.length>uniform.fit;
     for(const g of r.mixed?r.grid.zones:[uniform]){
       const x=r.x+inset+(g.dx||0),y=r.y+inset+(g.dy||0);
       for(let k=0;k<g.fit&&items.length<n;k++){
         const pos={x:x+(k%g.cols)*(g.w+gap),y:y+Math.floor(k/g.cols)*(g.h+gap),w:g.w,h:g.h,s:r.s,j:r.j,id:items.length+1};
         r.labels.push(pos);items.push(pos);
       }
     }
   }
   return {list,items,capacity};
 }
 // A paired measurement can be negative. Never count a plan as an observation.
 function measure(data){
   if(!Array.isArray(data)||data.length!==6||data.some((x,i)=>!Number.isFinite(x)||x<0||x>1e6||(i%3!==1&&!Number.isInteger(x)))||!data[0]||!data[3])throw Error('measurement');
   const [a,x,r,b,y,s]=data;
   return {base:x*100/a,run:y*100/b,delta:x*100/a-y*100/b,redo:s-r};
 }
 const api={examples,reuse,measure};
 root.PaperJobs=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
