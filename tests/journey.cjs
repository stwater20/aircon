const {chromium}=require('playwright'),a=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.PW_CHANNEL||undefined}),url=process.env.TEST_URL||'http://127.0.0.1:8080/',errs=[];
 const open=async(o={},clock='2026-12-23T10:00:00+08:00')=>{const c=await b.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Taipei',locale:'zh-TW',reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write'],...o}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));await p.clock.setFixedTime(new Date(clock));await p.goto(url);return p};
 const txt=(p,q)=>p.locator(q).innerText(),num=async(p,q)=>+(await txt(p,q)).replace(/\D/g,''),seg=(p,k,v)=>p.click(`[data-k="${k}"][data-v="${v}"]`);
 const fits=async p=>a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'橫向溢出');

 // 範例
 let p=await open();a.ok(await p.isVisible('#sample'));a.equal(await txt(p,'#costNum'),'1,411');a.match(await txt(p,'#cost'),/到 3,342 元/);a.match(await txt(p,'#facts'),/2,756 元[\s\S]*391 度[\s\S]*3\.61 元[\s\S]*第 3 級/);
 a.match(await txt(p,'#range'),/差到 3 倍/);a.equal(await p.locator('#stairs path.ac').count(),1);a.equal(await p.locator('.tag').count(),2);a.ok(await p.isHidden('#stale'));await fits(p);

 // 滑桿：主數字、階梯與底部列一起變
 const d0=await p.locator('#stairs path.ac').getAttribute('d');await p.locator('#f-hours').scrollIntoViewIfNeeded();const r=p.locator('input[type=range][aria-label^="每天開"]');await r.focus();for(let i=0;i<4;i++)await p.keyboard.press('ArrowRight');
 a.equal(await p.inputValue('#f-hours'),'12');a.notEqual(await p.locator('#stairs path.ac').getAttribute('d'),d0);a.ok(await num(p,'#costNum')>1411);a.ok(await p.isHidden('#sample'));await p.waitForSelector('#dock:not([hidden])');a.ok((await txt(p,'#dock')).includes(await txt(p,'#costNum')));
 // 不合理的數字不會改到結果，離開欄位後復原
 const keep=await txt(p,'#costNum');await p.fill('#f-cspf','0');a.ok(await p.isVisible('#f-cspf-err'));a.equal(await txt(p,'#costNum'),keep);await p.locator('#f-cspf').blur();a.equal(await p.inputValue('#f-cspf'),'3.2');a.ok(await p.isHidden('#f-cspf-err'));

 // 季節：同樣條件，非夏月比較便宜
 const summer=await num(p,'#costNum');await p.selectOption('#f-start','11');a.ok(await num(p,'#costNum')<summer);a.equal(await p.getAttribute('#hero','data-season'),'other');
 await p.selectOption('#f-start','custom');await p.fill('#f-from','2026-09-13');await p.fill('#f-to','2026-11-11');await p.locator('#f-to').blur();a.match(await txt(p,'#inputs'),/夏月 18 天、非夏月 42 天/);
 await p.fill('#f-base','175');await p.fill('#f-hours','0');a.match(await txt(p,'#facts'),/整期電費\s*685 元/);a.match(await txt(p,'#range'),/沒有開/);
 await p.fill('#f-hours','24');await p.fill('#f-days','31');a.ok(await num(p,'#costNum')>0);

 // 舊帳單推算、不知道規格、鍵盤操作
 await seg(p,'baseMode','bill');await p.fill('#f-billValue','1502');a.match(await txt(p,'#inputs'),/推算每個月約 350 度/);await p.fill('#f-billValue','150');a.match(await txt(p,'#inputs'),/看不出用了幾度/);await p.fill('#f-billValue','1502');
 await p.focus('[data-k="unitMode"][data-v="label"]');await p.keyboard.press('ArrowRight');a.equal(await p.getAttribute('[data-k="unitMode"][data-v="guess"]','aria-checked'),'true');await p.fill('#f-ping','5');await p.selectOption('#f-eff','1');a.match(await txt(p,'#inputs'),/2\.6 kW、CSPF 6\.23/);await p.check('#f-hot');a.match(await txt(p,'#inputs'),/2\.9 kW/);await p.selectOption('#f-eff','old');a.match(await txt(p,'#inputs'),/舊機可能更耗電/);await fits(p);

 // 分享與復原
 const cost=await txt(p,'#costNum');await p.click('#share');const link=await p.evaluate(()=>navigator.clipboard.readText());a.match(link,/#s=[\w-]+$/);
 await p.reload();a.equal(await txt(p,'#costNum'),cost,'重新整理後保留');
 const q=await open();await q.goto(link);await q.waitForFunction(()=>!location.hash);a.equal(await txt(q,'#costNum'),cost);a.equal(await q.locator('#rent .tag').count(),1);
 await q.click('#reset');a.equal(await txt(q,'#costNum'),'1,411');await q.click('#reset');a.equal(await txt(q,'#costNum'),cost);
 for(const bad of ['#s=xxxxxxxxxxxx','#s='+Buffer.from(JSON.stringify([9,99])).toString('base64url')]){await q.goto('about:blank');await q.goto(url+bad);a.match(await txt(q,'#toast'),/讀不出來/);a.equal(await txt(q,'#costNum'),cost)}
 const wild=Buffer.from(JSON.stringify([3,'<b>','x','2026-13-01','hack',-5,1e9,'a',7,0,'x',99,0,1e9,'yes','9',99,99,99,0,0,-1,0,13])).toString('base64url');await q.goto('about:blank');await q.goto(url+'#s='+wild);a.equal(await txt(q,'#costNum'),'1,411','超出範圍的值換回預設');await q.context().close();

 // 換機
 await p.click('#reset');await p.fill('#f-newCspf','5.97');a.match(await txt(p,'#swapBig'),/約 14\.5 年回本/);await p.fill('#f-newPrice','5000');a.match(await txt(p,'#swapBig'),/約 2\.6 年回本/);await p.fill('#f-newCspf','2.5');a.match(await txt(p,'#swapBig'),/不會比較低/);await p.fill('#f-newKw','7.2');a.match(await txt(p,'#swapForm'),/能力比現在這台大/);a.equal(await p.locator('#swap .tag').count(),0);

 // 房客
 a.match(await txt(p,'#rentBig'),/多收 663 元/);await p.fill('#f-rentPrice','2.79');a.match(await txt(p,'#rentBig'),/沒有超過/);a.match(await txt(p,'#rentOut'),/最多收 837 元/);await p.fill('#f-rentSub','1200');a.match(await txt(p,'#rentOut'),/比整張帳單還多/);await fits(p);
 await p.evaluate(()=>localStorage.setItem('aircon-bill-v1','{"base":"壞掉","hours":-3,"months":2}'));await p.reload();a.equal(await txt(p,'#costNum'),'1,411');await p.evaluate(()=>localStorage.setItem('aircon-bill-v1','不是 JSON'));await p.reload();a.equal(await txt(p,'#costNum'),'1,411');

 // 電價日期提醒
 for(const [now,shown] of [['2027-03-31T23:00:00+08:00',false],['2027-04-01T00:30:00+08:00',true]]){const s=await open({viewport:{width:1280,height:900}},now);a.equal(await s.isVisible('#stale'),shown,now);await fits(s);await s.context().close()}

 // 說明頁與窄螢幕
 for(const w of [1280,390,320,768]){await p.setViewportSize({width:w,height:800});await p.waitForTimeout(200);await fits(p)}
 await p.click('nav a[href="guide.html"]');a.match(await txt(p,'h1'),/冷氣電費怎麼算/);await p.setViewportSize({width:320,height:700});await fits(p);a.equal(await p.locator('#field-example a').getAttribute('href'),'https://rent-split.sectools.tw/');
 a.deepEqual(errs,[]);await b.close();console.log('journey ok');
})().catch(e=>{console.error(e);process.exit(1)});
