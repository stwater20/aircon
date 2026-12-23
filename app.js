(()=>{
'use strict';
const $=q=>document.querySelector(q),E=Engine,KEY='aircon-bill-v1',today=new Date();
const el=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(v===undefined||v===null||v===false)continue;if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k in e&&!k.includes('-')&&k!=='role')e[k]=v;else e.setAttribute(k,v===true?'':v)}for(const kid of kids.flat(3))if(kid!==null&&kid!==undefined&&kid!==false&&kid!=='')e.append(kid);return e};
const nt=n=>Math.round(n).toLocaleString('zh-TW'),two=n=>n.toFixed(2),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),MONTHS=Array.from({length:12},(_,i)=>i+1);

// 每個欄位的 [下限, 上限, 小數位數]；讀存檔與分享連結時也用同一份檢查。
const NUM={base:[0,3000,0],billValue:[1,100000,0],kw:[1,16,1],cspf:[2,10,2],ping:[1,27,1],hours:[0,24,1],days:[0,31,0],temp:[18,30,0],newKw:[1,16,1],newCspf:[2,10,2],newPrice:[0,500000,0],rentTotal:[1,500000,0],rentKwh:[1,100000,0],rentSub:[0,100000,1],rentPrice:[0,30,2]};
const PICK={months:[1,2],start:[...MONTHS,'custom'],baseMode:['month','bill'],billUnit:['kwh','twd'],billMonths:[1,2],unitMode:['label','guess'],type:['split','window'],eff:['median','1','2','3','4','5','old'],hot:[false,true],seasonFrom:MONTHS,seasonTo:MONTHS};
const START={months:2,start:7,from:'2026-05-20',to:'2026-07-18',baseMode:'month',base:300,billValue:1280,billUnit:'twd',billMonths:2,unitMode:'label',type:'split',kw:4.1,cspf:3.2,ping:6,hot:false,eff:'median',hours:10,days:30,temp:26,newKw:4.1,newCspf:5.97,newPrice:28000,seasonFrom:5,seasonTo:10,rentTotal:2790,rentKwh:1000,rentSub:300,rentPrice:5,touched:0};
const fit=(k,v)=>{const [lo,hi,dp]=NUM[k];return typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi&&Math.abs(v*10**dp-Math.round(v*10**dp))<1e-6};
const okDates=(a,b)=>{const p=E.periodFromDates(a,b,2);return p&&p.total>=20&&p.total<=75&&a>=TARIFF.effectiveFrom&&b<='2035-12-31'?p:null};
function clean(o){const d={...START};if(!o||typeof o!=='object')return d;for(const k in NUM)if(fit(k,o[k]))d[k]=o[k];for(const k in PICK)if(PICK[k].includes(o[k]))d[k]=o[k];if(typeof o.from==='string'&&typeof o.to==='string'&&okDates(o.from,o.to)){d.from=o.from;d.to=o.to}d.touched=[0,1,2,3,4,5,6,7].includes(o.touched)?o.touched:0;return d}
let S={...START},before=null,warned=false;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{if(!warned){warned=true;toast('瀏覽器不允許儲存，關掉分頁後設定會消失')}}};
// touched 的位元：1 冷氣試算、2 換機、4 房客。沒動過的區塊標成範例。
const change=(k,v,group)=>{S[k]=v;S.touched|=group;if(before){before=null;$('#reset').textContent='重設'}save()};

// ---- 分享：設定放在網址 # 後面，瀏覽器不會把它傳給伺服器
const SHARE=['months','start','from','to','baseMode','base','billValue','billUnit','billMonths','unitMode','type','kw','cspf','ping','hot','eff','hours','days','temp','newKw','newCspf','newPrice','seasonFrom','seasonTo'];
const shareUrl=()=>location.origin+location.pathname+'#s='+btoa(JSON.stringify(SHARE.map(k=>S[k]))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function readShare(){
 if(!location.hash.startsWith('#s='))return false;const raw=location.hash.slice(3);history.replaceState(null,'',location.pathname+location.search);
 try{if(!/^[\w-]{8,900}$/.test(raw))throw 0;const a=JSON.parse(atob(raw.replace(/-/g,'+').replace(/_/g,'/')));if(!Array.isArray(a)||a.length!==SHARE.length)throw 0;S=clean({...Object.fromEntries(SHARE.map((k,i)=>[k,a[i]])),touched:3});return true}catch{toast('這個連結的設定讀不出來');return false}
}

// ---- 計算
const periodNow=()=>S.start==='custom'?E.periodFromDates(S.from,S.to,S.months):E.periodFromMonth(today.getFullYear(),S.start,S.months);
const winter=m=>({months:m,total:30*m,summer:0,other:30*m});
function baseNow(){if(S.baseMode==='month')return S.base;const k=S.billUnit==='kwh'?S.billValue:E.kwhFromAmount(S.billValue,winter(S.billMonths));return k===null?null:k/S.billMonths}
const effCspf=(eff,type,kw)=>eff==='median'?E.medianCspf(type,kw):E.cspfOfGrade(type,kw,eff==='old'?5:+eff);
function unitNow(){if(S.unitMode==='label')return {kw:S.kw,cspf:S.cspf};const kw=E.kwFromPing(S.ping,S.hot);return {kw,cspf:effCspf(S.eff,S.type,kw)}}
function result(over={}){const s={...S,...over},p=periodNow(),b=(baseNow()??0)*S.months,run=s.hours*Math.min(s.days*S.months,p.total),u=E.usage({...unitNow(),hours:run,temp:s.temp});return {p,run,use:u,x:E.extra(b,u.typical,p),high:E.extra(b,u.high,p)}}

// ---- 表單元件
const checks=[];// 每次重算後更新的提示文字
const hintLine=fn=>{const e=el('p',{class:'hint'});checks.push(()=>{const t=fn();e.textContent=t||'';e.hidden=!t});return e};
function number(k,label,{unit='',slider=null,group=1}={}){
 const [lo,hi,dp]=NUM[k],id='f-'+k,err=el('p',{class:'err',id:id+'-err',hidden:true},`請填 ${lo.toLocaleString('zh-TW')} 到 ${hi.toLocaleString('zh-TW')}${dp?`，最多 ${dp} 位小數`:'的整數'}`);
 const inp=el('input',{id,type:'number',inputMode:dp?'decimal':'numeric',min:lo,max:hi,step:10**-dp,value:S[k],'aria-describedby':id+'-err'});
 const range=slider&&el('input',{type:'range',min:slider[0],max:slider[1],step:slider[2],value:S[k],'aria-label':label+'，拖曳調整'});
 const paint=()=>{if(range){range.style.setProperty('--p',clamp((S[k]-slider[0])/(slider[1]-slider[0])*100,0,100)+'%');range.setAttribute('aria-valuetext',S[k]+' '+unit)}};paint();
 const put=(v,from)=>{const good=fit(k,v);err.hidden=good;inp.setAttribute('aria-invalid',String(!good));if(!good)return;change(k,v,group);if(from!==inp)inp.value=v;if(range&&from!==range)range.value=v;paint();render()};
 inp.addEventListener('input',()=>put(inp.value===''?NaN:+inp.value,inp));
 inp.addEventListener('blur',()=>{if(inp.getAttribute('aria-invalid')==='true'){inp.value=S[k];err.hidden=true;inp.setAttribute('aria-invalid','false')}});
 if(range)range.addEventListener('input',()=>put(+range.value,range));
 return el('div',{class:'field'+(range?' ranged':'')},el('label',{htmlFor:id},label),el('span',{class:'num'},inp,unit&&el('span',{class:'unit'},unit)),range,err);
}
function seg(k,label,options,hide=true){
 const id='s-'+k;return el('div',{class:'field'},el('span',{class:'lab'+(hide?' sr':''),id},label),el('div',{class:'seg',role:'radiogroup','aria-labelledby':id},options.map(([v,t])=>el('button',{type:'button',role:'radio','data-k':k,'data-v':String(v),'aria-checked':String(S[k]===v),tabIndex:S[k]===v?0:-1,onclick:()=>{change(k,v,1);build();render();$(`[data-k="${k}"][data-v="${v}"]`).focus({preventScroll:true})}},t))));
}
const select=(k,label,options,{group=1,redo=false,hide=false}={})=>el('div',{class:'field'},el('label',{htmlFor:'f-'+k,class:hide?'sr':''},label),el('span',{class:'sel'},el('select',{id:'f-'+k,onchange:e=>{change(k,options[e.target.selectedIndex][0],group);if(redo){build();$('#f-'+k)?.focus({preventScroll:true})}render()}},options.map(([v,t])=>el('option',{value:String(v),selected:S[k]===v},t)))));
const EFF=[['median','近年機型的中間值'],['1','現行 1 級'],['2','現行 2 級'],['3','現行 3 級'],['4','現行 4 級'],['5','現行 5 級'],['old','找不到標示的舊機']];
const CHIPS=[['median','近年中間值'],['1','1 級下限'],['3','3 級下限']];

function build(){
 checks.length=0;const title=$('#calcTitle'),names={summer:'（夏月）',mixed:'（跨夏月）',other:''};
 const months=MONTHS.map(m=>[m,(S.months===2?`${m} 月和 ${m%12+1} 月`:`${m} 月`)+names[E.season(E.periodFromMonth(today.getFullYear(),m,S.months))]]);
 const dateErr=el('p',{class:'err',hidden:true},'期間要有 20 到 75 天，從 2025 年 10 月 1 日以後開始');
 const dates=S.start==='custom'&&[el('div',{class:'pair dates'},[['from','開始日'],['to','結束日']].map(([k,t])=>el('div',{class:'field'},el('label',{htmlFor:'f-'+k},t),el('span',{class:'num'},el('input',{id:'f-'+k,type:'date',value:S[k],min:TARIFF.effectiveFrom,max:'2035-12-31',onchange:()=>{const a=$('#f-from').value,b=$('#f-to').value,ok=okDates(a,b);dateErr.hidden=!!ok;if(ok){change('from',a,1);change('to',b,1);render()}}}))))),dateErr];
 $('#inputs').replaceChildren(title,
  el('fieldset',{},el('legend',{},'哪一期帳單'),seg('months','幾個月收一次',[[2,'兩個月一期'],[1,'每個月一期']]),select('start','用電月份',[...months,['custom','照帳單填起訖日']],{redo:true}),dates,hintLine(()=>{const p=periodNow(),k=E.season(p);return k==='mixed'?`夏月 ${p.summer} 天、非夏月 ${p.other} 天，照天數比例混合計價。`:k==='summer'?'夏月是 6 月 1 日到 9 月 30 日，第二級起單價較高。':'整期都是非夏月，單價較低。'})),
  el('fieldset',{},el('legend',{},'冷氣以外的用電'),seg('baseMode','怎麼填',[['month','填每月度數'],['bill','用舊帳單推算']]),
   S.baseMode==='month'?number('base','每個月大約',{unit:'度',slider:[0,1000,10]}):[el('p',{class:'hint'},'找一張沒開冷氣的非夏月帳單。'),seg('billMonths','那張帳單是',[[2,'兩個月'],[1,'一個月']],false),el('div',{class:'pair'},select('billUnit','帳單上的',[['twd','金額'],['kwh','度數']],{redo:true}),number('billValue',S.billUnit==='twd'?'多少錢':'多少度',{unit:S.billUnit==='twd'?'元':'度'})),hintLine(()=>{const b=baseNow();return b===null?'這個金額沒有超過最低電費，看不出用了幾度，先當作 0 度。':`推算每個月約 ${nt(b)} 度。`})]),
  el('fieldset',{},el('legend',{},'這台冷氣'),seg('unitMode','怎麼填',[['label','看能源標示'],['guess','不知道規格']]),select('type','型式',[['split','分離式'],['window','窗型']]),
   S.unitMode==='label'?[el('div',{class:'pair'},number('kw','冷氣能力',{unit:'kW'}),number('cspf','CSPF')),hintLine(()=>{const g=E.gradeOf(S.type,S.kw,S.cspf);return `推估年耗電量 ${nt(E.labelKwh(S.kw,S.cspf))} 度，可和標示對照。${g?`約等於現行 ${g} 級。`:'比現行 5 級的下限還低。'}`})]
   :[number('ping','房間大小',{unit:'坪',slider:[2,20,.5]}),el('label',{class:'check'},el('input',{type:'checkbox',id:'f-hot',checked:S.hot,onchange:e=>{change('hot',e.target.checked,1);render()}}),'西曬或頂樓'),select('eff','省電程度',EFF),hintLine(()=>{const u=unitNow();return `先用 ${u.kw.toFixed(1)} kW、CSPF ${two(u.cspf)} 計算。坪數換算是台電的粗估。`+(S.eff==='old'?'CSPF 用現行 5 級的下限，舊機可能更耗電。':S.eff==='median'?'':'CSPF 用該級的下限。2025 年以前的級數標準較寬，舊標示不能直接比。')})]),
  el('fieldset',{},el('legend',{},'怎麼開'),number('hours','每天開',{unit:'小時',slider:[0,24,.5]}),number('days','每月開',{unit:'天',slider:[0,31,1]}),number('temp','設定溫度',{unit:'度',slider:[18,30,1]}),hintLine(()=>S.temp<26?'台電建議設在 26 到 28 度。':'')));
 const month=(k,t)=>select(k,t,MONTHS.map(m=>[m,m+' 月']),{group:2});
 $('#swapForm').replaceChildren(
  el('div',{class:'col'},el('h3',{},'現在這台'),hintLine(()=>{const u=unitNow();return `${u.kw.toFixed(1)} kW、CSPF ${two(u.cspf)}。每天 ${S.hours} 小時、每月 ${S.days} 天，設 ${S.temp} 度。`}),el('p',{class:'hint'},el('a',{href:'#inputs'},'到上面修改'))),
  el('div',{class:'col'},el('h3',{},'要買的那台'),el('div',{class:'pair'},number('newKw','冷氣能力',{unit:'kW',group:2}),number('newCspf','CSPF',{group:2})),el('div',{class:'chips',role:'group','aria-label':'帶入分離式機型的 CSPF'},CHIPS.map(([v,t])=>el('button',{type:'button',onclick:()=>{change('newCspf',effCspf(v,'split',S.newKw),2);$('#f-newCspf').value=S.newCspf;render()}},t))),hintLine(()=>{const d=S.newKw-unitNow().kw;return Math.abs(d)<.35?'':`能力比現在這台${d<0?'小':'大'}，用電差距有一部分來自這裡。同一個房間最好用相近的能力來比。`}),number('newPrice','含安裝的價格',{unit:'元',group:2})),
  el('div',{class:'col'},el('h3',{},'一年開冷氣的月份'),el('div',{class:'pair'},month('seasonFrom','從'),month('seasonTo','到')),hintLine(()=>`一年開 ${E.monthRange(S.seasonFrom,S.seasonTo).length} 個月，其他用電每月 ${nt(baseNow()??0)} 度。`)));
 $('#rentForm').replaceChildren(number('rentTotal','台電帳單總額',{unit:'元',group:4}),number('rentKwh','帳單用電度數',{unit:'度',group:4}),number('rentSub','房間分表度數',{unit:'度',group:4}),number('rentPrice','房東每度收',{unit:'元',group:4}));
}

// ---- 畫面
const mark=(c,t)=>el('li',{},el('i',{class:c}),t),bar=(t,value,part,c,extra)=>el('div',{class:'bar'},el('span',{},t),el('b',{},value),el('i',{},el('i',{class:c,style:`width:${clamp(part*100,0,100)}%`})),extra&&el('small',{},extra));
let liveTimer;
function render(){
 // 還沒動過換機區時，新機的能力跟著現在這台。
 if(!(S.touched&2)){S.newKw=Math.min(16,unitNow().kw);$('#f-newKw').value=S.newKw}
 checks.forEach(f=>f());const {x,high,p,run,use}=result(),kind=E.season(p),hero=$('#hero');
 // 主視覺
 hero.dataset.season=kind;hero.dataset.on=String(x.ac>0);$('#sample').hidden=!!(S.touched&1);
 $('#cost').replaceChildren(el('b',{id:'costNum'},nt(x.cost)),x.ac?el('span',{id:'costHigh'},`到 ${nt(high.cost)} 元`):el('span',{},'元'));
 $('#range').textContent=x.ac?'前面是一般用法，後面是幾乎全程滿載。同一台冷氣每小時的用電可以差到 3 倍，請當估計看。':'冷氣沒有開，這期只有其他用電。';
 $('#facts').replaceChildren(...[['整期電費',nt(x.with.total)+' 元'],['冷氣用電',nt(x.ac)+' 度'],['冷氣平均每度',x.ac?two(x.average)+' 元':'沒有開'],['最後落在',`第 ${x.last.tier} 級`]].map(([a,b])=>el('div',{},el('dt',{},a),el('dd',{},b))));
 clearTimeout(liveTimer);liveTimer=setTimeout(()=>{$('#live').textContent=x.ac?`冷氣讓這期電費多約 ${nt(x.cost)} 元，滿載時約 ${nt(high.cost)} 元。整期約 ${nt(x.with.total)} 元。`:`冷氣沒有開。整期約 ${nt(x.with.total)} 元。`},500);
 $('#acTemp').textContent=S.temp;[...$('#digits').children].forEach((t,i)=>t.textContent=String(x.with.kwh%1e5).padStart(5,'0')[i]);
 const kw=x.ac&&run?use.typical/run:0;hero.style.setProperty('--spin',(kw?clamp(1.9/kw,1.6,12):16).toFixed(2)+'s');hero.style.setProperty('--chill',clamp((32-S.temp)/9,.32,1).toFixed(2));
 // 階梯
 $('#stepNote').textContent='每一塊的面積就是金額。'+(x.ac?`冷氣從第 ${E.tiers(x.base+1,p).filter(t=>t.kwh).at(-1).tier} 級開始疊，最後一度要 ${two(x.last.price/100)} 元。`:'')+(kind==='mixed'?'單價已照夏月和非夏月的天數混合。':'');
 Charts.stairs($('#stairs'),x,high,p);
 $('#legend').replaceChildren(mark('k-base',`其他用電 ${nt(x.base)} 度，${nt(x.without.total)} 元`),mark('k-ac',`冷氣 ${nt(x.ac)} 度，${nt(x.cost)} 元`),...x.ac?[mark('k-high',`滿載時再多 ${nt(high.cost-x.cost)} 元`)]:[],...kind==='summer'?[mark('k-other','非夏月的單價')]:[]);
 $('#tierTable').replaceChildren(el('table',{},el('thead',{},el('tr',{},[['級距','度'],['單價','元'],['其他','度'],['冷氣','度'],['冷氣的錢','元']].map(([t,u])=>el('th',{scope:'col'},t,el('small',{},u))))),el('tbody',{},x.rows.filter((t,i)=>t.kwh||!i).map(t=>el('tr',{},el('th',{scope:'row'},t.to===Infinity?`${nt(t.from+1)} 以上`:`${nt(t.from+1)}–${nt(t.to)}`),el('td',{},two(t.price/100)),el('td',{},nt(t.base)),el('td',{},nt(t.ac)),el('td',{},(t.ac*t.price/100).toLocaleString('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2})))))),el('p',{class:'note'},x.with.minimum||x.without.minimum?`用電太少時收最低電費，這期是 ${nt(TARIFF.minimumPerMonth/100*S.months)} 元，所以各級加總會和差額不同。`:'帳單四捨五入到元，加總可能差 1 元。'));
 // 少付多少
 const less=Math.max(0,S.hours-2),plans=[S.temp<30&&[`調高 1 度，設 ${S.temp+1} 度`,{temp:S.temp+1}],[`每天少開 ${S.hours-less} 小時`,{hours:less}],S.temp<30&&['兩個都做',{temp:S.temp+1,hours:less}]].filter(Boolean).map(([t,c])=>[t,x.cost-result(c).x.cost]);
 $('#tips').replaceChildren(...!x.ac?[el('p',{},'冷氣沒有開，沒有可以再省的。')]:plans.map(([t,v])=>bar(t,`少 ${nt(v)} 元`,v/Math.max(1,x.cost),'cool')));
 // 換機
 const use1={hours:S.hours,days:S.days,temp:S.temp},ms=E.monthRange(S.seasonFrom,S.seasonTo),b=baseNow()??0,year=today.getFullYear(),A=E.yearly({...unitNow(),...use1},b,ms,year),B=E.yearly({kw:S.newKw,cspf:S.newCspf,...use1},b,ms,year),saving=A.cost-B.cost,years=S.newPrice?E.payback(S.newPrice,saving):0,big=Math.max(A.cost,B.cost,1),line=el('div',{class:'line'});
 $('#swapOut').replaceChildren(el('div',{class:'verdict'},el('p',{class:'big',id:'swapBig'},!A.kwh?'冷氣沒有開，無法比較':saving<=0?'電費不會比較低':!S.newPrice?`每年少 ${nt(saving)} 元`:years>20?'20 年內回不了本':years<1?'不到 1 年回本':`約 ${years.toFixed(1)} 年回本`),el('p',{},!A.kwh?'到上面填每天開幾小時、每月開幾天。':saving<=0?'照現在的用法，新的這台一年電費沒有比較低。':`一年少付 ${nt(saving)} 元電費。`+(years>12?'只看電費不划算，等舊機要修再換比較合理。':'')),bar('現在這台',nt(A.cost)+' 元',A.cost/big,'hot',`冷氣一年約 ${nt(A.kwh)} 度`),bar('要買的那台',nt(B.cost)+' 元',B.cost/big,'cool',`冷氣一年約 ${nt(B.kwh)} 度`)),el('div',{},el('h3',{},'累計花費'),line,el('ul',{class:'legend'},mark('k-old','現在這台的電費'),mark('k-new','新機價格加電費'))));
 Charts.payback(line,{price:S.newPrice,oldCost:A.cost,newCost:B.cost,years:saving>0&&S.newPrice?years:null});
 // 房客
 const t=E.tenant({total:S.rentTotal,kwh:S.rentKwh,sub:S.rentSub,price:S.rentPrice}),m=Math.max(t.average,S.rentPrice,.01);
 $('#rentOut').replaceChildren(el('div',{class:'verdict '+(t.ok?'fine':'over')},el('p',{class:'big',id:'rentBig'},t.ok?'沒有超過上限':`比上限多收 ${nt(t.over)} 元`),el('p',{},`這期平均每度 ${two(t.average)} 元，${S.rentSub.toLocaleString('zh-TW')} 度最多收 ${nt(t.cap)} 元。房東收 ${nt(t.charged)} 元。`)),
  el('div',{class:'bars'},bar('上限',`每度 ${two(t.average)} 元`,t.average/m,'cool'),bar('房東收',`每度 ${two(S.rentPrice)} 元`,S.rentPrice/m,t.ok?'base':'hot')),
  el('p',{class:'note'},(S.rentSub>S.rentKwh?'分表度數比整張帳單還多，請再確認一次。':'')+'帳單上有印「當期每度平均電價」時，以帳單印的數字為準。'));
 for(const [id,bit] of [['swap',2],['rent',4]]){const h=$(`#${id}Title`),tag=h.querySelector('.tag');if(S.touched&bit)tag?.remove();else if(!tag)h.append(' ',el('span',{class:'tag'},'範例數字'))}
 $('#dock').replaceChildren(Charts.mini(x),el('span',{},'冷氣多 ',el('b',{},nt(x.cost)),x.ac?` 到 ${nt(high.cost)} 元`:' 元'),el('small',{},`整期約 ${nt(x.with.total)} 元`));
}
let toastTimer;function toast(t){const b=$('#toast');b.textContent=t;b.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>b.hidden=true,3600)}
document.addEventListener('keydown',e=>{const g=e.target.closest?.('[role=radiogroup]'),d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!g||!d)return;e.preventDefault();const list=[...g.querySelectorAll('[role=radio]')];list[(list.indexOf(e.target)+d+list.length)%list.length].click()});
$('#share').onclick=async()=>{const u=shareUrl();$('.copy')?.remove();try{await navigator.clipboard.writeText(u);toast('已複製連結，裡面沒有房客電費的數字')}catch{const i=el('input',{type:'text',readOnly:true,value:u,class:'copy','aria-label':'分享連結'});$('#share').closest('.cardhead').after(i);i.select();toast('請手動複製這個連結')}};
$('#reset').onclick=()=>{if(before){S=before;before=null;$('#reset').textContent='重設';toast('已復原')}else{before=S;S={...START};$('#reset').textContent='復原';toast('已換回範例')}save();build();render()};
const day=s=>{const [y,m,d]=s.split('-');return `${y} 年 ${+m} 月 ${+d} 日`},link=(h,t)=>el('a',{href:h,target:'_blank',rel:'noopener'},t);
$('#basis').append('電價用',link(TARIFF.source,'台電住宅用非時間電價'),`，${day(TARIFF.effectiveFrom)}起適用。${day(TARIFF.decision.date)}的`,link(TARIFF.decision.url,'電價審議會'),`決議「${TARIFF.decision.text}」，下次審議預計在 ${TARIFF.nextReview}。`);
const local=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
if(local>TARIFF.validThrough){$('#stale').hidden=false;$('#stale').append(el('p',{},el('b',{},'電價可能已經調整。'),`這裡的費率只查證到 ${day(TARIFF.decision.date)}的決議，請先對照`,link(TARIFF.source,'台電電價表'),'。'))}

const small=matchMedia('(max-width:999px)'),tight=matchMedia('(max-width:1139px)'),crop=()=>{$('#scene').setAttribute('viewBox',tight.matches?'576 40 674 452':'0 0 1440 540');$('#scene').setAttribute('preserveAspectRatio',tight.matches?'xMidYMid slice':'xMaxYMid slice')};
// 手機捲到表單時，底部跟著顯示結果；看得到主數字、階梯圖或進入下面的工具時收起來。
let heroSeen=true;const later=new Set(),dock=()=>{$('#dock').hidden=!small.matches||heroSeen||later.size>0};
new IntersectionObserver(a=>{heroSeen=a.at(-1).isIntersecting;dock()}).observe($('#cost'));
const watch=new IntersectionObserver(a=>{for(const e of a)later[e.isIntersecting?'add':'delete'](e.target);dock()},{rootMargin:'0px 0px -30% 0px'});for(const q of ['#stairs','#swap','#rent','.basis','footer'])watch.observe($(q));
small.addEventListener('change',dock);tight.addEventListener('change',crop);crop();$('#tierDetails').open=!small.matches;
let width=0;new ResizeObserver(()=>{const w=$('#stairs').clientWidth;if(w!==width){width=w;render()}}).observe($('#stairs'));
addEventListener('hashchange',()=>{if(readShare()){save();build();render()}});
if(readShare())save();else try{S=clean(JSON.parse(localStorage.getItem(KEY)||'null'))}catch{}
build();render();
})();
