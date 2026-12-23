# [冷氣電費試算](https://aircon.sectools.tw/)

開冷氣，這期電費會多多少？用台電住宅電價的六個級距，算出有開和沒開兩張帳單的差額。也能比較兩台冷氣的回本年數，以及對照房客每度電費的上限。

[算法說明與限制](guide.html)

- `tariff.js`：電價、審議日期、能源效率分級和機型中位數。
- `engine.js`：帳單、跨季天數、冷氣用電估計、換機比較、房客上限。瀏覽器與 Node 共用，沒有相依套件。
- `charts.js`：電費階梯和回本線。
- `app.js`：表單、主畫面、儲存與分享連結。

## 電價變動時

1. 改 `tariff.js` 的 `TARIFF`：`effectiveFrom`、`decision`、`validThrough`、`nextReview` 和 `tiers`。單價的單位是分，2.55 元寫成 255。
2. 改 `guide.html` 第 01、02、05 節的表格和例子。測試會比對說明頁的數字，不一致就會失敗。
3. 更新 `tests/engine.test.cjs` 的現行電價案例，把目前的單價移到舊電價測試。
4. 分級基準改版時，更新同一個檔案的 `GRADES`。

電價來源是[台電電價表](https://www.taipower.com.tw/2289/2290/46940/46945/normalPost)。過了 `validThrough`，首頁會提醒費率可能已經調整。

## 哪些是估計

冷氣度數是估計值。`0.478` 和 `1188.4` 由登錄機型反推，不是官方公式。「調高 1 度省 6%」是台電和能源署的經驗值。兩個月最低 200 元由每月 100 元推得。跨季帳單可能與台電差 1 元。

## 測試

```sh
node --test tests/*.test.cjs
python3 -m http.server 8080 --bind 127.0.0.1
PW_CHANNEL=chrome node tests/journey.cjs
```

第三行需要先安裝 Playwright。GitHub Actions 驗證後發布靜態檔案。

設定存在訪客的瀏覽器。分享連結把試算條件放在網址片段，不含房客電費的數字。

程式碼以 [MIT License](LICENSE) 釋出。`assets/work-sans.woff2` 字型依 SIL Open Font License 使用，授權檔在 `assets/work-license.txt`，不在 MIT 範圍內。
