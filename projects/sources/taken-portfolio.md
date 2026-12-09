---
title: Taken：一個人兩個半月做出的桌面工作台
subtitle: 從零開始，704 次提交、一套自己的 Markdown 圖表系統
accent: teal
---

> 這是 2026-12-08 的原稿，寫給 Taken 的 Markdown 閱讀器看；圖表區塊在 GitHub 上會顯示成原始文字。
> 網站專案頁的數字以較新的統計為準。公開前拿掉了提交編號與部分截圖。

::: tldr Taken 把終端機、Git、資料庫、Notebook、瀏覽器與文件放進同一個 macOS 視窗
約 ==11 週、704 次提交==，2026-09-23 到 12-08。程式量約 14.7 萬行 TypeScript、3 萬行 Rust。

這份文件讓外部讀者看到做了什麼、長什麼樣、怎麼管品質。畫面來自真實運作的 App，圖是 Taken 自己的 Markdown 區塊畫的。
:::

## 一張圖看全貌

核心是 **Workspace → Pane → Tab** 三層：專案是 Workspace，視窗切成 Pane，Pane 放多個 Tab。Tab 裝的是真資源，不是模擬畫面。

==終端機由獨立 daemon 持有==，App 重開後接回同一個 shell。

```arch
party: 畫面層（React + TypeScript）
  ws | Workspace／Pane／Tab | 版面、鍵位、命令面板
  md | Markdown 紙面 | 7 個區塊家族、圖表、變更標記
party: 原生層（Tauri + Rust）
  host | App 主程序 | 檔案、Git、瀏覽器子視窗
  db | taken-database | 唯讀連線五種資料庫
party: 終端機 daemon
  daemon | 常駐 daemon | 持有 PTY、重播 1 MiB
  core | taken-terminal-core | 真 PTY 讀取與重播
ws -> host: 開資源
ws -> md: 開文件
host -> db: 查詢
host <-> daemon: 輸入 || 輸出
daemon -> core: 讀 PTY
caption: App 重啟後，畫面層向 daemon 要回原本的終端機。
```

- 畫面層與原生層各有專屬測試
- Rust 拆成三個獨立 crate
- 終端機與資料庫不連結 UI，可單獨測

## 11 週的時間線

提交量集中在 10 月：先做出一套 OMP 代理工作台，10 月 5 日整個移除，改成一個==空白 Dashboard 加上一排真資源工具==；之後每週加一種資源或一種圖。

```arch
view: timeline
lane: a | 9 月下旬
lane: b | 10 月
lane: c | 11 月
lane: d | 12 月
step: s1 | a | system | 代理工作台 | 對話、快問、語音
step: s2 | b | system | 10/5 全部棄用 | Dashboard 留白
step: s3 | b | artifact | 原生資源分頁 | 終端機、Git、資料庫、Notebook、瀏覽器、PDF、影片
step: s4 | b | artifact | Markdown 紙面 | 區塊家族、手寫圖表
step: s5 | c | artifact | Issue 工作台 | 帳本與排程
step: s6 | c | artifact | 本機學習區 | 講義與作答
step: s7 | d | artifact | 寫作地板 | 變更標記、比較、流程圖排線
s1 -> s2: 重新定位
s2 -> s3: 改做真資源
s3 -> s4: 讀寫文件
s4 -> s5: 接外部工作
s5 -> s6: 學習
s6 -> s7: 品質
```

```chart type=columns
| 月份 | 提交數 |
|---|---|
| 9 月 | 78 |
| 10 月 | 327 |
| 11 月 | 201 |
| 12 月（到 8 日） | 98 |
```

| 項目 | 數量 |
|---|---|
| 提交 | 704 |
| 其中新功能 | 223 |
| TypeScript／TSX | 約 14.7 萬行 |
| 其中測試 | 約 7.8 萬行 |
| Rust | 約 3.1 萬行 |
| Rust 測試 | 606 個 |
| 決策紀錄 | 64 篇 |
| 現行規格 | 36 頁 |
| 錯誤紀錄 | 55 筆（30 類） |

## 看得到的畫面

同一個 App 的畫面如下，資料取自示範專案 `demo-notes`。==主畫面刻意留白==，能力都是使用者自己開的工具。

- 取法：取下 App 畫面結構，在瀏覽器重播截圖
- 例外：終端機是 canvas，取不下來
- 終端機文字由真實 PTY 緩衝區讀出後疊上

### 空白 Dashboard

啟動後主區域完全空白，左側 40px 是工具列。這是 10 月 5 日的設計決定：不放統計、不放卡片，工具自己會說話。

（圖未收錄：空白 Dashboard，左側只有一排工具圖示）

### 終端機

真 PTY、跟隨 Ghostty 設定、支援 kitty 鍵盤協定。App 升級或當掉==不會殺死 shell==。

![終端機分頁（文字由真實 PTY 緩衝區讀出後疊上），顯示 git log --graph 與 sqlite3 查詢結果](../img/taken-terminal.jpg)

### Commit 抽屜

仿 PyCharm：勾選要提交的檔案、Amend、Commit and Push。左邊的抽屜一次只開一個，推開版面而不是蓋在上面。

![Commit 抽屜列出已修改與未版本控制的檔案，旁邊是終端機](../img/taken-commit.jpg)

### Git 歷史

分支與 HEAD 標籤、圖形歷史、提交詳情。Workspace 固定為專案根，可在分支與 worktree 之間切換。

![Git 歷史：分支圖、HEAD 與 main 標籤、提交詳情](../img/taken-git-history.jpg)

### 資料庫

SQLite、PostgreSQL、MySQL、MongoDB、Redis 都是==唯讀==連線，左邊是 schema，右邊是資料與 SQL 主控台。

![資料庫：左側 schema，右側顯示 notes 表的資料列](../img/taken-database.jpg)

### 命令面板

所有動作與檔案都在同一個搜尋框。快捷鍵是一張可編輯的資料表，不是散在程式裡。

（圖未收錄：命令面板列出 Reload、Open File、Commit、Push 等動作與快捷鍵）

## Markdown 是這個工作台的畫布

Taken 把 Markdown 當成寫文件、畫圖、做報告的共同語言。==一個 fence 就是一張圖==，改一行字圖就跟著變，不用開繪圖軟體。

下面三張圖來自一份只有約 1.9 KB 的原稿。

泳道：誰在哪一步接手。原稿 13 行。

（圖未收錄：泳道圖：學習者、教學代理、本機圖譜三條泳道與交接箭頭）

流程分岔：判斷框的兩條出路自動從不同方向離開，線不穿過方框。

（圖未收錄：流程圖：口述後依有無選取文字分岔，菱形判斷框兩條出路）

資料圖：20 種圖種，表格就是資料來源。

（圖未收錄：啞鈴圖：四個項目兩種做法的差距）

### 這比手寫 HTML 短多少？

結論：==純文字沒有省，省在圖==。下表是本次實際量測，HTML 都只算文件正文，已扣掉頁面共用外殼。

| 內容 | Markdown 原稿 | 正文 HTML | 倍數 |
|---|---|---|---|
| 39 篇決策紀錄（純文字）平均 | 2,712 位元組 | 3,226 位元組 | 約 1.2 倍 |
| 架構規格頁（表格與程式碼） | 7,278 位元組 | 12,555 位元組 | 約 1.7 倍 |
| 圖表範例頁（泳道＋流程＋圖表） | 1,920 位元組 | 92,672 字元 | 約 48 倍 |

```chart type=compare
| 內容 | 位元組 |
|---|---|
| 圖表範例頁 原稿 | 1920 |
| 圖表範例頁 HTML | 92672 |
```

- 前兩列：HTML 取靜態頁的主內容區
- 第三列：Taken 算出的 DOM，含 5 張 SVG
- 手寫 HTML 也要自己畫這 5 張 SVG
- 一張圖約 10 行原稿，==差距全在圖上==

## 工程紀律

一個人做 11 週而不失控，靠的是把「踩過的錯」變成「機器擋得住的檢查」。

```swim
lane: dev | 開發
lane: gate | 機器
lane: rec | 紀錄
step: red | dev | 先寫測試 | 要在斷言上失敗
step: fix | dev | 實作 | 讓測試轉綠
step: ui | dev | 真 App 走一遍 | 第一旅程
step: hook | gate | 推送前總檢查 | 型別、風格、全部測試、模組化
step: ledger | rec | 記進錯誤帳 | 一類錯一筆，指到擋它的測試
red -> fix: 紅燈
fix -> ui: 綠燈
ui -> hook: 交付
hook -> ledger: 出事時
ledger --> red: 新檢查
caption: 同一類錯誤第二次出現時，補的是會擋住它的檢查，不是備忘。
```

- 每個 worktree 一個測試實例
- 重型建置排隊，不搶資源
- Rust 建置交給另一台 Mac
- 最小模組要能單獨測
- 決策寫成 ADR，過時的標明被誰取代

### Git 結構

分支只是暫時的，==主線永遠可安裝==；移除功能前先打標籤。

```arch
party: 主線
  main | main | 整合分支，永遠可安裝
party: 開發
  wt | wt/* worktree | 每項改動一個隔離工作區
  pr | 合併請求 | 約 426 個 PR 編號
party: 封存
  tag | archive／milestone 標籤 | 移除前的版本可取回
wt -> pr: 推送前驗證
pr -> main: 合併
main -> tag: 移除功能前封存
caption: 棄用功能前先打標籤，之後才能放心刪掉。
```

## 做過但收掉、與試過的方向

這些做過、也用過，後來決定不留。==刪除有 ADR 與封存標籤==，不是默默消失。

- 代理整合（對話、快問、語音、記憶）：10/5 整組移除
- ⌘R Router 與指揮台：退役後改成普通終端機分頁
- 外部 session 讀取與掃描：全部棄用
- 示範看板：被空白 Dashboard 取代

## 讀者下一步

不需要操作。想深入看，==三個入口==：決策紀錄講為什麼，現行規格講怎麼運作，錯誤帳講踩過什麼。
