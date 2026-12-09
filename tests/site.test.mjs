import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderResumeHtml } from "../scripts/resume-pdf.mjs";

async function servePortfolio() {
  const server = createServer(async (request, response) => {
    const paths = new Map([
      ["/", ["index.html", "text/html; charset=utf-8"]],
      ["/assets/max-wordmark.png", ["assets/max-wordmark.png", "image/png"]],
      ["/assets/ai-123-mark.svg", ["assets/ai-123-mark.svg", "image/svg+xml"]],
      ["/assets/ai-health-mark.svg", ["assets/ai-health-mark.svg", "image/svg+xml"]],
      ["/assets/max-type-mark.png", ["assets/max-type-mark.png", "image/png"]],
      ["/resume/max-wang-resume.pdf", ["resume/max-wang-resume.pdf", "application/pdf"]],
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
  const [, experience] = page.match(/<ol class="experience-index">([\s\S]*?)<\/ol>/) ?? [];
  assert.match(experience, /鑫翼資訊[\s\S]*<time datetime="2008">2008—2012<\/time>[\s\S]*輔英科技大學[\s\S]*資訊工程系/, "Education closes the experience list");
  assert.doesNotMatch(page, /為什麼拆開/);
  assert.doesNotMatch(page, /Principal Engineer \/ Tech Lead/);
  assert.match(page, /<h1 id="about-title">王博生 Max Wang<\/h1>/);
  const [, introduction] = page.match(/<p class="masthead__tagline">([^<]+)<\/p>/) ?? [];
  assert.match(introduction, /資深後端工程師.*18 人技術團隊.*CRM 與 Workshop.*Python、FastAPI.*財務流程自動化/);
  assert.match(introduction, /常駐高雄，可長期遠端/);

  const projects = new Map([...page.matchAll(/<article class="project">[\s\S]*?<h3>([^<]+)<\/h3>([\s\S]*?)<\/article>/g)]
    .map(([, title, copy]) => [title, copy]));
  assert.equal(projects.size, 9, "The homepage should show the nine approved portfolio projects");

  const resumeSource = (await readFile("resume/max-wang-resume.md", "utf8")).replace(/==|\s/g, "");
  for (const title of [
    "Taken：終端機、Git、資料庫與文件在同一個視窗",
    "max-type 與 tg-type：本機語音輸入與免切換的中英輸入法",
    "Kodama：替 AI 助理保存有出處的記憶",
    "OMP Home：讓 AI 寫程式照規矩交付",
  ]) {
    // A number is compared together with the character after it, so "5 張" cannot be satisfied by an unrelated 5.
    for (const figure of projects.get(title).replace(/<[^>]+>/g, " ").replace(/\s/g, "").match(/(?<![\d.,])(?:\d[\d,.]*\d|\d)\D/g)) {
      assert.ok(new RegExp(`(?<![\\d.,])${figure.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(resumeSource), `${title}: ${figure} is not in the resume`);
    }
  }
  assert.match(projects.get("媒體業 CRM：企業流程整合與 AI 獎金試算"), /既有訂單系統.*兩套系統並行[\s\S]*應收追蹤[\s\S]*Excel 辦法[\s\S]*財務覆核後核定/);
  assert.match(projects.get("KOL 合作管理：跨渠道邀約與郵件回覆分流"), /Email 邀約與 Instagram 私訊管理[\s\S]*婉拒自動致謝[\s\S]*合作協商交由營運[\s\S]*確認排程/);
  assert.match(projects.get("LINE 客服與約課"), /客服與課程預約集中在同一個聊天室/);
  assert.match(projects.get("私人 LINE 助理"), /來電可自行接聽或交由助理應答/);
  assert.match(projects.get("Taken：終端機、Git、資料庫與文件在同一個視窗"), /App 重開，shell 不會斷[\s\S]*712 次提交[\s\S]*17\.8 萬行[\s\S]*五種資料庫[\s\S]*64 篇決策紀錄/);
  assert.match(projects.get("max-type 與 tg-type：本機語音輸入與免切換的中英輸入法"), /不用切中英[\s\S]*4,742 次聽寫[\s\S]*7\.62% 降到 5\.79%[\s\S]*348\.62 元[\s\S]*62\.9% 升到 74\.0%[\s\S]*逐筆比對/);
  assert.match(projects.get("Kodama：替 AI 助理保存有出處的記憶"), /11 個 MCP 工具[\s\S]*140,172 筆記憶[\s\S]*21 題[\s\S]*19\.0% 升到 47\.6%[\s\S]*35\.9 秒降到 3\.3 秒[\s\S]*9\.4 GB 降到 2\.8 GB/);
  assert.match(projects.get("OMP Home：讓 AI 寫程式照規矩交付"), /沒有證據就退回[\s\S]*873 次提交、523 個合併請求[\s\S]*1,638 個[\s\S]*81 類[\s\S]*50 類已有機器檢查/);
  assert.match(projects.get("Subtext：Chrome 雙語翻譯與朗讀"), /網頁雙語對照[\s\S]*YouTube 雙語字幕[\s\S]*本機 Ollama 或雲端模型/);
  assert.doesNotMatch(page, /按鍵音效|62\.35%/);
  assert.doesNotMatch(page, /Panvela|SWD/);
  assert.doesNotMatch(page, /Proof ·/);
  assert.doesNotMatch(page, /TG-Type：macOS 情境語音輸入|tg-type-mark/);
  assert.doesNotMatch(page, /Quartz HID/);
  assert.doesNotMatch(page, /BM25|身份代理/);
  assert.match(projects.get("max-type 與 tg-type：本機語音輸入與免切換的中英輸入法"), /<img src="assets\/max-type-mark\.png"[^>]*alt="max-type 標誌"/);
  assert.doesNotMatch(page, /InputMethodKit|假設|音節約束/);

  const maxTypeMark = await fetch(`http://127.0.0.1:${port}/assets/max-type-mark.png`);
  assert.equal(maxTypeMark.status, 200);
  assert.equal(maxTypeMark.headers.get("content-type"), "image/png");
  assert.ok((await maxTypeMark.arrayBuffer()).byteLength > 10_000);

  const wordmark = await fetch(`http://127.0.0.1:${port}/assets/max-wordmark.png`);
  assert.equal(wordmark.status, 200);
  assert.equal(wordmark.headers.get("content-type"), "image/png");
  assert.ok((await wordmark.arrayBuffer()).byteLength > 10_000);

  assert.match(page, /<a href="resume\/max-wang-resume\.pdf">履歷 PDF ↓<\/a>/);
  const resume = await fetch(`http://127.0.0.1:${port}/resume/max-wang-resume.pdf`);
  assert.equal(resume.status, 200);
  assert.equal(resume.headers.get("content-type"), "application/pdf");
  assert.equal(Buffer.from(await resume.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
});

test("resume PDF is searchable and built from the current resume", async () => {
  const source = await readFile("resume/max-wang-resume.md");
  const pdf = (await readFile("resume/max-wang-resume.pdf")).toString("latin1");

  const targets = [...pdf.matchAll(/begincmap[\s\S]*?endcmap/g)].flatMap(([map]) => map.match(/\[[^\]]*\]/g) ?? []).join("");
  assert.match(targets, /<[0-9A-F]{4}>/i, "The PDF should carry glyph-to-text maps");
  // Radical look-alikes (U+2E80–U+2FDF) render like 工、生、用 but break search and copy.
  assert.deepEqual(targets.match(/<2(?:E[89A-F]|F[0-9A-D])[0-9A-F]>/gi) ?? [], []);

  assert.match(pdf.slice(-200), new RegExp(`% resume-source-sha256 ${createHash("sha256").update(source).digest("hex")}`));
});

test("resume converter rejects Markdown it would print verbatim", () => {
  const frontMatter = "---\ntitle: 王博生\nsubtitle: 工程師\n---\n\n";
  assert.match(renderResumeHtml(`${frontMatter}## 經歷\n\n==十年==開發，[信箱](mailto:a@b.c)\n\n- 一項\n`), /<h2>經歷<\/h2>\n<p><mark>十年<\/mark>開發，<a href="mailto:a@b\.c">信箱<\/a><\/p>[\s\S]*<ul>\n<li>一項<\/li>\n<\/ul>/);
  for (const unsupported of ["# 大標", "#### 小標", "**粗體**字", "1. 編號", "  - 縮排", "| 表 | 格 |", "> 引用", "`code`"]) {
    assert.throws(() => renderResumeHtml(`${frontMatter}${unsupported}\n`), /line 6/, unsupported);
  }
});
