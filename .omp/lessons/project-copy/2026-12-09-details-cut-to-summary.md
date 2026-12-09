==專案被摘要成三行==，原稿的架構、取捨與量測在網站和 PDF 上都不見了。

## 發生什麼

`d-c9a2b933`：第一輪改版把四個自己的專案各濃縮成一段加三條重點。使用者指出原稿有很多技術細節，網站與 PDF 都要有，CakeResume 再連回網站。

沒帶過去的有四樣：架構圖、每個決定的原因、量測條件、沒做到的事。

==修正方向==：每個專案一頁，固定七段。網站頁與 PDF 章節由同一份 `projects/<slug>.md` 轉出。

## 證明

==兩種漏法都會紅==，補上四份專案說明後 `node --test tests/site.test.mjs` 7/7 通過（exit 0）。

原本的漏法是只有首頁卡片，沒有專案頁。測試失敗（exit 1，3 過 1 敗）：

```
the homepage card should link to its project page
```

變體是專案頁存在，但「為什麼」只列功能。`parseProject` 拒絕轉檔（exit 1），網站頁與 PDF 都出不來：

```
Error: 為什麼這樣做 needs at least three decisions, has 0
```

## 不是哪一類

==這不是轉檔問題==。`pdf-text-layer` 是轉出的字元錯；這次轉檔沒錯，錯在內容被刪到只剩功能清單。

它和 12-01 那筆同類。當時是標題沒說工程決策，這次是整段決策被摘要掉，所以補上機器檢查。
