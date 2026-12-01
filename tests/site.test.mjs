import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";

async function servePortfolio() {
  const server = createServer(async (request, response) => {
    const paths = new Map([
      ["/", ["index.html", "text/html; charset=utf-8"]],
      ["/assets/max-wordmark.png", ["assets/max-wordmark.png", "image/png"]],
      ["/assets/tg-type-mark.svg", ["assets/tg-type-mark.svg", "image/svg+xml"]],
      ["/assets/ai-123-mark.svg", ["assets/ai-123-mark.svg", "image/svg+xml"]],
      ["/assets/ai-health-mark.svg", ["assets/ai-health-mark.svg", "image/svg+xml"]],
      ["/assets/max-type-mark.png", ["assets/max-type-mark.png", "image/png"]],
    ]);
    const entry = paths.get(request.url);
    if (!entry) {
      response.writeHead(404).end();
      return;
    }

    try {
      const file = await readFile(entry[0]);
      response.writeHead(200, { "content-type": entry[1] }).end(file);
    } catch {
      response.writeHead(404).end();
    }
  });

  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return server;
}

test("serves Max's Chinese portfolio landing page", async t => {
  const server = await servePortfolio();
  t.after(() => server.close());
  const { port } = server.address();

  const response = await fetch(`http://127.0.0.1:${port}/`);
  const page = await response.text();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/html; charset=utf-8");
  assert.match(page, /<img src="assets\/max-wordmark\.png"[^>]*alt="Max Wang 水墨倒影字標"/);
  assert.match(page, /https:\/\/www\.cake\.me\/resumes\/s724959099/);
  assert.match(page, /https:\/\/github\.com\/s724959099/);
  assert.match(page, /https:\/\/www\.instagram\.com\/583_maxwang\//);
  assert.match(page, /TransglobalUS/);
  assert.match(page, /<h2 id="experience-title">Experience<\/h2>/);
  assert.match(page, /<h2 id="projects-title">專案與作品<\/h2>/);
  assert.doesNotMatch(page, /latest first|authored systems|six groups/);
  assert.doesNotMatch(page, /輔英科技大學/);
  assert.doesNotMatch(page, /為什麼拆開/);
  assert.doesNotMatch(page, /Principal Engineer \/ Tech Lead/);
  assert.match(page, /<h1 id="about-title">王博生 Max Wang<\/h1>/);
  const [, introduction] = page.match(/<p class="masthead__tagline">([^<]+)<\/p>/) ?? [];
  assert.match(introduction, /資深後端工程師.*18 人技術團隊.*CRM 與 Workshop.*Python、FastAPI.*財務流程自動化/);
  assert.match(introduction, /常駐高雄，可長期遠端/);

  const projects = new Map([...page.matchAll(/<article class="project">[\s\S]*?<h3>([^<]+)<\/h3>([\s\S]*?)<\/article>/g)]
    .map(([, title, copy]) => [title, copy]));
  assert.equal(projects.size, 7, "The homepage should show the seven approved portfolio projects");
  assert.match(projects.get("媒體業 CRM：企業流程整合與 AI 獎金試算"), /既有訂單系統.*兩套系統並行[\s\S]*應收追蹤[\s\S]*Excel 辦法[\s\S]*財務覆核後核定/);
  assert.match(projects.get("KOL 合作管理：跨渠道邀約與郵件回覆分流"), /Email 邀約與 Instagram 私訊管理[\s\S]*婉拒自動致謝[\s\S]*合作協商交由營運[\s\S]*確認排程/);
  assert.match(projects.get("LINE 客服與約課"), /客服與課程預約集中在同一個聊天室/);
  assert.match(projects.get("私人 LINE 助理"), /來電可自行接聽或交由助理應答/);
  assert.match(projects.get("TG-Type：macOS 情境語音輸入"), /專有名詞[\s\S]*常用詞庫[\s\S]*逾時仍可輸出原始轉錄/);
  assert.match(projects.get("max-type：整合鍵盤與語音的 macOS 個人化輸入法"), /自行訓練[\s\S]*ㄋㄏ → 你好[\s\S]*長句整句選字[\s\S]*語音聽寫[\s\S]*未參與訓練的真實輸入/);
  assert.match(projects.get("Subtext：Chrome 雙語翻譯與朗讀"), /網頁雙語對照[\s\S]*YouTube 雙語字幕[\s\S]*本機 Ollama 或雲端模型/);
  assert.doesNotMatch(page, /按鍵音效|62\.35%/);
  assert.doesNotMatch(page, /Kodama|Panvela|SWD/);
  assert.doesNotMatch(page, /Proof ·/);
  assert.match(projects.get("TG-Type：macOS 情境語音輸入"), /<img src="assets\/tg-type-mark\.svg"[^>]*alt="TG-Type 標誌"/);
  assert.doesNotMatch(page, /Quartz HID/);
  assert.doesNotMatch(page, /BM25|身份代理/);
  assert.match(projects.get("max-type：整合鍵盤與語音的 macOS 個人化輸入法"), /<img src="assets\/max-type-mark\.png"[^>]*alt="max-type 標誌"/);
  assert.doesNotMatch(page, /InputMethodKit|假設|音節約束/);

  const maxTypeMark = await fetch(`http://127.0.0.1:${port}/assets/max-type-mark.png`);
  assert.equal(maxTypeMark.status, 200);
  assert.equal(maxTypeMark.headers.get("content-type"), "image/png");
  assert.ok((await maxTypeMark.arrayBuffer()).byteLength > 10_000);

  const wordmark = await fetch(`http://127.0.0.1:${port}/assets/max-wordmark.png`);
  assert.equal(wordmark.status, 200);
  assert.equal(wordmark.headers.get("content-type"), "image/png");
  assert.ok((await wordmark.arrayBuffer()).byteLength > 10_000);

  const mark = await fetch(`http://127.0.0.1:${port}/assets/tg-type-mark.svg`);
  assert.equal(mark.status, 200);
  assert.match(await mark.text(), /<svg[\s\S]*<\/svg>/);
});
