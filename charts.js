// 三張 SVG 圖：電費階梯（面積等於金額）、手機底部的縮小版，以及換機回本線。
(function(root){
'use strict';
const NS='http://www.w3.org/2000/svg',s=(t,a={},...k)=>{const e=document.createElementNS(NS,t);for(const n in a)e.setAttribute(n,a[n]);e.append(...k);return e};
const n0=v=>Math.round(v).toLocaleString('zh-TW'),yuan=c=>(c/100).toFixed(2);
function stairs(box,x,high,p){
 const W=Math.max(270,box.clientWidth),small=W<520,H=small?272:428,m={l:small?6:10,r:small?6:10,t:34,b:42},total=x.base+x.ac,top=high.base+high.ac;
 let end=Math.max(top*1.05,x.rows[1].to*1.08);const next=x.rows.find(r=>r.to>=top);if(next&&next.to<Infinity&&next.to*1.1<end*1.3)end=Math.max(end,next.to*1.1);
 const seen=x.rows.filter(r=>r.from<end),maxP=Math.max(...seen.map(r=>r.price))*1.02,X=k=>m.l+(W-m.l-m.r)*k/end,floor=H-m.b,Y=c=>floor-(floor-m.t)*c/maxP;
 const svg=s('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H,role:'img','aria-label':`電費階梯圖。其他用電 ${n0(x.base)} 度，冷氣 ${n0(x.ac)} 度，最後落在第 ${x.last.tier} 級，每度 ${yuan(x.last.price)} 元。`});
 svg.append(s('defs',{},s('pattern',{id:'pHigh',width:7,height:7,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'},s('rect',{width:7,height:7,fill:'#f1f9fb'}),s('path',{d:'M0 0v7',stroke:'#7fcfe4','stroke-width':3}))));
 const area=(a,b,fill,cls)=>{if(!(b>a))return;let d=`M${X(a)} ${floor}`;for(const r of seen){const u=Math.max(a,r.from),v=Math.min(b,r.to);if(v>u)d+=`L${X(u)} ${Y(r.price)}H${X(v)}`}svg.append(s('path',{d:d+`V${floor}Z`,fill,...cls&&{class:cls}}))};
 area(0,end,'#e6eef0');area(0,x.base,'#235f6d','base');area(x.base,total,'#92e0f5','ac');area(total,Math.min(top,end),'url(#pHigh)');
 const step=f=>seen.map((r,i)=>`${i?'V':'M'+X(r.from)+' '}${Y(f(r))}H${X(Math.min(r.to,end))}`).join('');
 if(p.summer===p.total){let q='';for(const r of seen.slice(1))q+=`M${X(r.from)} ${Y(r.other)}H${X(Math.min(r.to,end))}`;svg.append(s('path',{d:q,fill:'none',stroke:'#fff','stroke-width':4}),s('path',{d:q,fill:'none',stroke:'#0c303b','stroke-width':2,'stroke-dasharray':'5 4'}))}
 svg.append(s('path',{d:step(r=>r.price),fill:'none',stroke:'#0c303b','stroke-width':2}),s('path',{d:`M${m.l} ${floor}H${W-m.r}`,stroke:'#0c303b','stroke-width':1.5}));
 for(const r of seen){const a=X(r.from),b=X(Math.min(r.to,end)),w=b-a;if(w>30)svg.append(s('text',{x:(a+b)/2,y:Y(r.price)-9,'text-anchor':'middle','font-size':small?12.5:14,'font-weight':650,fill:'#0c303b'},w>104?`每度 ${yuan(r.price)} 元`:yuan(r.price)))}
 let lastX=X(0)+14;for(const r of seen)if(r.to<end&&X(r.to)-lastX>32){const at=X(r.to);svg.append(s('path',{d:`M${at} ${floor}v6`,stroke:'#0c303b'}));if(x.ac&&Math.abs(at-X(total))<22)continue;lastX=at;svg.append(s('text',{x:at,y:floor+19,'text-anchor':'middle','font-size':12,fill:'#4a646b'},n0(r.to)))}
 svg.append(s('text',{x:m.l,y:floor+19,'font-size':12,fill:'#4a646b'},'0 度'));
 if(x.ac){const mark=X(total),flip=mark>W-60?'end':mark<60?'start':'middle';svg.append(s('path',{d:`M${mark} ${Y(x.last.price)}V${floor+25}`,stroke:'#c8402b','stroke-width':2}),s('text',{x:mark,y:floor+38,'text-anchor':flip,'font-size':12.5,'font-weight':650,fill:'#b03621'},`用到 ${n0(total)} 度`))}
 const put=(a,b,color,l1,l2)=>{const w=X(b)-X(a),c=(X(a)+X(b))/2;if(w<(small?46:62))return;svg.append(s('text',{x:c,y:floor-31,'text-anchor':'middle','font-size':small?12:13.5,fill:color},l1),s('text',{x:c,y:floor-12,'text-anchor':'middle','font-size':small?13:16,'font-weight':680,fill:color},l2))};
 put(0,x.base,'#fff',X(x.base)-X(0)>90?'其他用電':'其他',n0(x.without.total)+' 元');put(x.base,total,'#08303a','冷氣',n0(x.cost)+(X(total)-X(x.base)>70?' 元':''));
 box.replaceChildren(svg);
}
function mini(x){
 const W=84,H=38,total=x.base+x.ac,end=Math.max(total*1.04,x.rows[1].to),seen=x.rows.filter(r=>r.from<end),max=Math.max(...seen.map(r=>r.price)),svg=s('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H,'aria-hidden':'true'});
 for(const r of seen)for(const [a,b,fill] of [[0,end,'#1d4c59'],[0,x.base,'#5f9aa8'],[x.base,total,'#92e0f5']]){const from=Math.max(r.from,a),to=Math.min(r.to,b,end);if(to>from)svg.append(s('rect',{x:from/end*W,width:(to-from)/end*W,y:H-H*r.price/max,height:H*r.price/max,fill}))}
 return svg;
}
function payback(box,{price,oldCost,newCost,years}){
 const W=Math.max(270,box.clientWidth),small=W<520,H=small?236:264,m={l:46,r:small?16:122,t:22,b:34},span=years?Math.min(20,Math.max(5,Math.ceil(years*1.25))):10,hi=Math.max(oldCost*span,price+newCost*span)*1.06||1;
 const X=t=>m.l+(W-m.l-m.r)*t/span,Y=v=>H-m.b-(H-m.t-m.b)*v/hi,meet=years&&years<=span,svg=s('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H,role:'img','aria-label':meet?`大約第 ${years.toFixed(1)} 年，兩條累計花費線交會。`:`${span} 年內，新機加電費的累計花費沒有低於現在這台的電費。`});
 const raw=hi/5,mag=10**Math.floor(Math.log10(raw)),step=[1,2,5,10].map(k=>k*mag).find(k=>k>=raw)||raw;
 for(let v=0;v<=hi;v+=step)svg.append(s('path',{d:`M${m.l} ${Y(v)}H${W-m.r}`,stroke:v?'#dbe6e8':'#0c303b','stroke-width':v?1:1.5}),s('text',{x:m.l-7,y:Y(v)+4,'text-anchor':'end','font-size':12,fill:'#4a646b'},v>=1e4?+(v/1e4).toFixed(1)+' 萬':n0(v)));
 const tick=span>12?4:span>6?2:1;for(let t=0;t<=span;t+=tick)svg.append(s('text',{x:X(t),y:H-m.b+20,'text-anchor':'middle','font-size':12,fill:'#4a646b'},t?t+' 年':'現在'));
 svg.append(s('path',{d:`M${X(0)} ${Y(0)}L${X(span)} ${Y(oldCost*span)}`,stroke:'#c8402b','stroke-width':3,fill:'none','stroke-linecap':'round'}),s('path',{d:`M${X(0)} ${Y(price)}L${X(span)} ${Y(price+newCost*span)}`,stroke:'#157a92','stroke-width':3,fill:'none','stroke-linecap':'round'}));
 if(!small){let a=Y(oldCost*span)+5,b=Y(price+newCost*span)+5;if(Math.abs(a-b)<20){const up=a<b,mid=(a+b)/2;a=mid+(up?-10:10);b=mid+(up?10:-10)}svg.append(s('text',{x:W-m.r+9,y:a,'font-size':13,'font-weight':650,fill:'#b03621'},'現在這台的電費'),s('text',{x:W-m.r+9,y:b,'font-size':13,'font-weight':650,fill:'#0e6277'},'新機加電費'))}
 if(meet){const cx=X(years),cy=Y(oldCost*years);svg.append(s('circle',{cx,cy,r:6.5,fill:'#fff',stroke:'#0c303b','stroke-width':3}),s('text',{x:Math.max(cx-9,m.l+52),y:cy-13,'text-anchor':'end','font-size':14,'font-weight':680,fill:'#0c303b'},`${years.toFixed(1)} 年`))}
 box.replaceChildren(svg);
}
root.Charts={stairs,mini,payback};
})(globalThis);
