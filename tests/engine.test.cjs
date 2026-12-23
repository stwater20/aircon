const test=require('node:test'),a=require('node:assert/strict'),E=require('../engine.js'),{TARIFF,GRADES}=require('../tariff.js');
const flat={summer:(m,d=30*m)=>({months:m,total:d,summer:d,other:0}),nonSummer:(m,d=30*m)=>({months:m,total:d,summer:0,other:d})};
// [編號, 度數, 月數, 季節或起訖日, 未進位金額, 應繳金額]。原始出處見 README。
const CASES=[
 ['T01',700,2,['2026-04-01','2026-05-31'],1501.6,1502],['T02',1000,2,'summer',2790.2,2790],['T03',1000,2,'nonSummer',2440.6,2441],['T04',418,1,'summer',1083.5,1084],['T05',308,1,'nonSummer',638.48,638],
 ['T06',350,2,['2026-09-13','2026-11-11',18,42],685.37,685],['T07',120,1,'summer',213.6,214],['T08',121,1,'summer',216.15,216],['T09',121,1,'nonSummer',215.86,216],['T10',330,1,'summer',749.1,749],
 ['T11',330,1,'nonSummer',688.2,688],['T12',500,1,'summer',1395.1,1395],['T13',500,1,'nonSummer',1220.3,1220],['T14',700,1,'summer',2423.1,2423],['T15',700,1,'nonSummer',2068.3,2068],
 ['T16',1000,1,'summer',4355.1,4355],['T17',1001,1,'summer',4363.96,4364],['T18',1000,1,'nonSummer',3649.3,3649],['T19',240,2,'summer',427.2,427],['T20',660,2,'summer',1498.2,1498],
 ['T21',1400,2,'summer',4846.2,4846],['T22',2000,2,'summer',8710.2,8710],['T23',2400,2,'summer',12254.2,12254],['T24',2400,2,'nonSummer',10110.6,10111],['T25',20,1,'nonSummer',35.6,100],
 ['T26',40,2,'nonSummer',71.2,200],['T27',112,2,'nonSummer',199.36,200],['T28',113,2,'nonSummer',201.14,201],['T29',900,2,['2026-05-10','2026-07-08',38,22],2306.58,2307],['T30',800,2,['2026-09-10','2026-11-09',21,40],1888.823,1889],
 ['T31',500,2,'summer',1090.2,1090],['T32',800,2,'summer',2030.2,2030]];
test('現行電價 32 組帳單',()=>{a.equal(CASES.length,32);for(const [id,kwh,m,s,exact,total] of CASES){const p=Array.isArray(s)?E.periodFromDates(s[0],s[1],m):flat[s](m);if(Array.isArray(s)&&s[2])a.deepEqual([p.summer,p.other],[s[2],s[3]],id);const b=E.bill(kwh,p);a.equal(b.total,total,id);a.ok(Math.abs(b.exact-exact)<.006,`${id} ${b.exact}`)}});
test('舊電價 6 組，與台電網頁印出的合計相同',()=>{
 const old={...TARIFF,tiers:[[120,163,163],[330,238,210],[500,352,289],[700,480,394],[1000,566,460],[Infinity,699,548]].map(([upTo,summer,other])=>({upTo,summer,other}))};
 for(const [kwh,s,m,total] of [[600,'nonSummer',2,1147],[750,'nonSummer',2,1533],[1400,'summer',2,4508],[1400,'nonSummer',2,3832],[1100,'summer',1,4651],[1100,'nonSummer',1,3844]])a.equal(E.bill(kwh,flat[s](m),old).total,total)});
test('整月份的天數與季節',()=>{
 a.deepEqual({...E.periodFromMonth(2026,7,2)},{from:'2026-07-01',to:'2026-08-31',months:2,total:62,summer:62,other:0});
 const p=E.periodFromMonth(2026,5,2);a.deepEqual([p.summer,p.other,E.season(p)],[30,31,'mixed']);a.equal(E.season(E.periodFromMonth(2026,9,1)),'summer');a.equal(E.season(E.periodFromMonth(2026,10,2)),'other');
 a.equal(E.periodFromMonth(2026,12,2).to,'2027-01-31');a.equal(E.periodFromMonth(2028,2,1).total,29);
 for(const bad of [['2026-02-30','2026-03-20'],['2026-05-02','2026-05-01'],['x','2026-05-01'],['2026-01-01','2026-12-31']])a.equal(E.periodFromDates(...bad,2),null)});
test('電費隨度數遞增，兩個月帳單等於兩張相同的單月帳單',()=>{for(const p of [flat.summer(2),flat.nonSummer(1),E.periodFromMonth(2026,9,2)]){let last=0;for(let k=0;k<2600;k++){const b=E.bill(k,p);a.ok(b.total>=last);last=b.total;a.equal(b.rows.reduce((s,r)=>s+r.kwh,0),k)}}
 for(let k=60;k<1300;k+=7)a.ok(Math.abs(E.bill(2*k,flat.summer(2)).exact-2*E.bill(k,flat.summer(1)).exact)<1e-6)});
test('由金額反推度數',()=>{for(const p of [flat.nonSummer(2),flat.summer(1),E.periodFromMonth(2026,5,2)])for(let k=130;k<2500;k+=13){const got=E.kwhFromAmount(E.bill(k,p).total,p);a.ok(Math.abs(got-k)<=1,`${k} -> ${got}`)}a.equal(E.kwhFromAmount(200,flat.nonSummer(2)),null);a.equal(E.kwhFromAmount(1502,flat.nonSummer(2)),700)});
test('冷氣多付的錢是兩張帳單相減',()=>{const x=E.extra(500,300,flat.summer(2));a.equal(x.cost,940);a.equal(x.average.toFixed(2),'3.13');a.equal(x.last.tier,3);a.deepEqual(x.rows.map(r=>[r.base,r.ac]),[[240,0],[260,160],[0,140],[0,0],[0,0],[0,0]]);
 a.equal(E.extra(500,0,flat.summer(2)).cost,0);a.equal(E.extra(0,20,flat.nonSummer(1)).cost,0)});
test('標示年耗電量與登錄資料相符',()=>{for(const [kw,cspf,printed] of [[2.2,6.28,416],[2.8,6.23,534],[3.6,6.3,679],[4.1,5.97,816],[5.2,5.6,1103],[7.2,5.39,1588],[7.2,4.15,2060],[16,3.41,5583]])a.ok(Math.abs(E.labelKwh(kw,cspf)-printed)/printed<.002)});
test('用電估計：一般、偏高與溫度',()=>{const u=E.usage({kw:2.8,cspf:5.6,hours:100});a.equal(u.high,50);a.ok(Math.abs(u.typical-23.9)<1e-9);
 const t=n=>E.usage({kw:2.8,cspf:5.6,hours:100,temp:n}).typical;a.ok(Math.abs(t(28)/t(27)-.94)<1e-9);a.ok(Math.abs(t(27)/t(26)-.94)<1e-9);for(let n=16;n<=30;n++)a.ok(t(n)<=50)});
test('坪數與能源效率分級',()=>{a.equal(E.kwFromPing(5,false),2.6);a.equal(E.kwFromPing(5,true),2.9);a.equal(E.cspfOfGrade('split',4,1),6.23);a.equal(E.cspfOfGrade('split',4.1,1),5.6);a.equal(E.cspfOfGrade('window',2.2,5),3.4);
 a.equal(E.medianCspf('split',2.6),6.3);a.equal(E.medianCspf('window',7),4.15);a.equal(E.gradeOf('split',4.1,5.97),1);a.equal(E.gradeOf('split',2.8,5.69),2);a.equal(E.gradeOf('split',2.8,3.9),null);
 for(const k of ['window','split'])for(const [,v] of GRADES[k])a.deepEqual(v,v.slice().sort((x,y)=>y-x))});
test('換機比較與月份範圍',()=>{a.deepEqual(E.monthRange(5,10),[5,6,7,8,9,10]);a.deepEqual(E.monthRange(11,2),[11,12,1,2]);a.deepEqual(E.monthRange(7,7),[7]);
 const old=E.yearly({kw:4.1,cspf:3.8,hours:10,days:30,temp:26},300,[7]),one=E.extra(300,E.usage({kw:4.1,cspf:3.8,hours:300,temp:26}).typical,E.periodFromMonth(2026,7,1));a.deepEqual([old.cost,old.kwh],[one.cost,one.ac]);
 a.ok(E.yearly({kw:4.1,cspf:6,hours:10,days:30,temp:26},300,[5,6,7]).cost<E.yearly({kw:4.1,cspf:3.8,hours:10,days:30,temp:26},300,[5,6,7]).cost);a.equal(E.payback(30000,3000),10);a.equal(E.payback(30000,0),null);
 a.equal(E.yearly({kw:4.1,cspf:4,hours:10,days:31,temp:27},300,[6]).kwh,E.yearly({kw:4.1,cspf:4,hours:10,days:30,temp:27},300,[6]).kwh)});
test('房客電費上限',()=>{const r=E.tenant({total:2790,kwh:1000,sub:300,price:5});a.equal(r.average,2.79);a.equal(r.cap,837);a.equal(r.charged,1500);a.equal(r.over,663);a.equal(r.ok,false);a.equal(E.tenant({total:2790,kwh:1000,sub:300,price:2.79}).ok,true)});
test('說明頁的例子與引擎相同',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../guide.html'),'utf8'),n=v=>v.toLocaleString('en-US'),has=s=>a.ok(html.includes(s),s);
 const use=E.usage({kw:4.1,cspf:3.2,hours:600,temp:26}).typical,s=E.extra(600,use,E.periodFromMonth(2026,7,2)),w=E.extra(600,use,E.periodFromMonth(2026,11,2));
 has(`估計用 ${s.ac} 度`);has(`＝ ${n(s.without.total)} 元`);has(`＝ ${n(s.with.total)} 元`);has(`<strong>${n(s.cost)} 元</strong>，平均每度 ${s.average.toFixed(2)} 元`);has(`${n(w.without.total)} 元和 ${n(w.with.total)} 元，冷氣多 ${n(w.cost)} 元`);
 const m=E.usage({kw:2.8,cspf:6.23,hours:480});has(`約 ${Math.round(m.typical)} 度，滿載約 ${Math.round(m.high)} 度`);has(`算出來是 ${Math.round(E.labelKwh(4.1,5.97))} 度`);
 for(const t of TARIFF.tiers)has(`<td>${(t.summer/100).toFixed(2)} 元</td><td>${(t.other/100).toFixed(2)} 元</td>`)});
