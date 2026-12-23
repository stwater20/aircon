// 電價有變動時只改這個檔案。金額單位是「分」（1 元 = 100 分），避免小數誤差。
(function(root){
'use strict';
const TARIFF={
 name:'台電表燈非時間電價（住宅用）',
 effectiveFrom:'2025-10-01',
 // 最近一次電價審議的日期與結論。行政院新聞稿只寫「115 年下半年」；到 2027 年 3 月底是媒體的說明。
 // 過了 validThrough，頁面會提醒費率可能已經調整。
 decision:{date:'2026-12-16',text:'115 年下半年電價不調整',url:'https://www.ey.gov.tw/Page/88F151FFCE5C741E/d46a42dd-e42a-465c-908e-b20c72f652d2'},
 validThrough:'2027-03-31',
 nextReview:'2027 年 3 月前後',
 source:'https://www.taipower.com.tw/2289/2290/46940/46945/normalPost',
 summer:{from:[6,1],to:[9,30]},
 // upTo 是每月累計度數上限，兩個月一期時級距加倍。
 tiers:[
  {upTo:120,summer:178,other:178},
  {upTo:330,summer:255,other:226},
  {upTo:500,summer:380,other:313},
  {upTo:700,summer:514,other:424},
  {upTo:1000,summer:644,other:527},
  {upTo:Infinity,summer:886,other:703}
 ],
 // 台電只寫每月 100 元，兩個月 200 元是依此推得。
 minimumPerMonth:10000
};
// 能源效率分級標準（2025-01-01 起），各值是該級的 CSPF 下限，順序為 1 級到 5 級。
const GRADES={
 effectiveFrom:'2025-01-01',source:'https://ea03.moeaea.gov.tw/e0410/03/gen/law/upt.aspx?p0=55',
 window:[[2.2,[4.48,4.23,4,3.75,3.4]],[4,[4.55,4.3,4.05,3.8,3.45]],[7.1,[4.28,4.05,3.82,3.58,3.25]],[71,[4.15,3.92,3.7,3.47,3.15]]],
 split:[[4,[6.23,5.69,5.16,4.63,4.1]],[7.1,[5.6,5.15,4.68,4.23,3.78]],[10,[5.37,4.92,4.49,4.05,3.62]],[14,[5.18,4.76,4.35,3.92,3.5]],[71,[5.03,4.62,4.22,3.81,3.4]]]
};
// 政府開放資料 16451（核准日到 2026-12-11）各能力範圍的型號中位數：[冷氣能力 kW, CSPF]。
const MEDIANS={
 source:'https://data.gov.tw/dataset/16451',
 split:[[2.3,6.42],[2.8,6.3],[3.6,6.24],[4.1,5.7],[5,5.7],[6.3,5.7],[7.2,5.41],[8.5,5.38]],
 window:[[2.2,4.48],[2.8,4.56],[3.6,4.56],[4.1,4.47],[5,4.3],[6.3,4.28],[7.2,4.15]]
};
const api={TARIFF,GRADES,MEDIANS};
if(typeof module!=='undefined')module.exports=api;else Object.assign(root,api);
})(globalThis);
