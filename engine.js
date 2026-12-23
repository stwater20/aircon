// 純計算：電費級距、跨季天數、冷氣用電估計、換機比較、房客電費上限。沒有畫面，也不連網。
(function(root){
'use strict';
const {TARIFF,GRADES,MEDIANS}=typeof module!=='undefined'?require('./tariff.js'):root;
const DAY=864e5,utc=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s);if(!m)return NaN;const t=Date.UTC(+m[1],m[2]-1,+m[3]),d=new Date(t);return d.getUTCMonth()===m[2]-1&&d.getUTCDate()===+m[3]?t:NaN};
const iso=t=>new Date(t).toISOString().slice(0,10);
const inSummer=(t,T=TARIFF)=>{const d=new Date(t),k=(d.getUTCMonth()+1)*100+d.getUTCDate(),[a,b]=[T.summer.from,T.summer.to].map(([m,x])=>m*100+x);return k>=a&&k<=b};
// 起訖日都算在內。
function periodFromDates(from,to,months,T=TARIFF){
 const a=utc(from),b=utc(to);if(!(a<=b))return null;const total=Math.round((b-a)/DAY)+1;if(total>100)return null;
 let summer=0;for(let t=a;t<=b;t+=DAY)if(inSummer(t,T))summer++;return {from,to,months,total,summer,other:total-summer};
}
const periodFromMonth=(year,month,months,T=TARIFF)=>periodFromDates(iso(Date.UTC(year,month-1,1)),iso(Date.UTC(year,month-1+months,0)),months,T);
const season=p=>p.summer===p.total?'summer':p.summer?'mixed':'other';

// 每一級用了幾度。單價依夏月與非夏月天數混合，等於台電的跨季公式。
function tiers(kwh,p,T=TARIFF){
 let from=0;return T.tiers.map((t,i)=>{const to=t.upTo*p.months,used=Math.max(0,Math.min(kwh,to)-from),row={tier:i+1,from,to,kwh:used,summer:t.summer,other:t.other,price:(t.summer*p.summer+t.other*p.other)/p.total};from=to;return row});
}
// 回傳單位為元。全程保留精確值，最後才四捨五入到元；跨季帳單可能與台電差 1 元。
function bill(kwh,p,T=TARIFF){
 kwh=Math.max(0,Math.round(kwh));const rows=tiers(kwh,p,T),sum=k=>rows.reduce((s,r)=>s+r.kwh*r[k],0);
 const exact=(sum('summer')*p.summer+sum('other')*p.other)/p.total/100,min=T.minimumPerMonth/100*p.months;
 return {kwh,rows,exact,total:Math.max(Math.floor(exact+.5+1e-9),min),minimum:exact<min};
}
// 由帳單金額反推度數；低於最低電費時無法判斷。
function kwhFromAmount(amount,p,T=TARIFF){
 if(bill(0,p,T).total>=amount)return null;let lo=0,hi=20000;while(lo<hi){const m=(lo+hi)>>1;bill(m,p,T).total<amount?lo=m+1:hi=m}
 return lo&&Math.abs(bill(lo-1,p,T).total-amount)<=Math.abs(bill(lo,p,T).total-amount)?lo-1:lo;
}

// 0.478 是由 CNS 3615 溫度時數表推得的平均負載率，1188.4 小時由能源署登錄資料比對而得，兩者都不是官方條文。
const LOAD=.478,LABEL_HOURS=1188.4,PER_DEGREE=.06,BASE_TEMP=27,KW_PER_PING={normal:.52,hot:.58};
function usage({kw,cspf,hours,temp=BASE_TEMP}){
 const full=kw/cspf*hours,load=Math.min(1,LOAD*(1-PER_DEGREE)**(temp-BASE_TEMP));return {typical:full*load,high:full};
}
const labelKwh=(kw,cspf)=>kw/cspf*LABEL_HOURS;
const kwFromPing=(ping,hot)=>Math.round(ping*KW_PER_PING[hot?'hot':'normal']*10)/10;
const band=(type,kw)=>(GRADES[type].find(b=>kw<=b[0])||GRADES[type].at(-1))[1];
const cspfOfGrade=(type,kw,grade)=>band(type,kw)[grade-1];
// 登錄型號的中位數，沒有依銷量加權。
const medianCspf=(type,kw)=>MEDIANS[type].reduce((a,b)=>Math.abs(b[0]-kw)<Math.abs(a[0]-kw)?b:a)[1];
const gradeOf=(type,kw,cspf)=>{const i=band(type,kw).findIndex(v=>cspf>=v);return i<0?null:i+1};

function extra(baseKwh,acKwh,p,T=TARIFF){
 const base=Math.round(baseKwh),ac=Math.round(acKwh),without=bill(base,p,T),withAc=bill(base+ac,p,T),cost=withAc.total-without.total,last=withAc.rows.filter(r=>r.kwh).at(-1)||withAc.rows[0];
 return {ac,base,cost,without,with:withAc,average:ac?cost/ac:0,last,rows:withAc.rows.map((r,i)=>({...r,base:without.rows[i].kwh,ac:r.kwh-without.rows[i].kwh}))};
}
// 一年只看開冷氣的那幾個月，每個月各算一張帳單。
function yearly(unit,basePerMonth,months,year=2026,T=TARIFF){
 let cost=0,kwh=0;for(const m of months){const p=periodFromMonth(year,m,1,T),u=usage({...unit,hours:unit.hours*Math.min(unit.days,p.total)}),x=extra(basePerMonth,u.typical,p,T);cost+=x.cost;kwh+=x.ac}
 return {cost,kwh};
}
const monthRange=(a,b)=>{const out=[a];while(a!==b&&out.length<12){a=a%12+1;out.push(a)}return out};
const payback=(price,saving)=>saving>0?price/saving:null;
// 2024-07-15 起：每度不得超過電費單當期每度平均電價。
function tenant({total,kwh,sub,price}){const average=total/kwh,cap=Math.floor(sub*average+1e-9),charged=Math.round(sub*price);return {average,cap,charged,over:Math.max(0,charged-cap),ok:price<=average+.005}}
const api={periodFromDates,periodFromMonth,season,tiers,bill,kwhFromAmount,usage,labelKwh,kwFromPing,cspfOfGrade,medianCspf,gradeOf,extra,yearly,monthRange,payback,tenant,LOAD,LABEL_HOURS,PER_DEGREE,BASE_TEMP};
if(typeof module!=='undefined')module.exports=api;else root.Engine=api;
})(globalThis);
