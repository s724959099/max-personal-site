import { createServer } from "node:http";
import { access, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderProjectPage } from "../scripts/build-projects.mjs";
import { PROJECT_SLUGS, parseProject, readProject } from "../scripts/project-doc.mjs";
import { pdfSourceDigest, renderResumeHtml } from "../scripts/resume-pdf.mjs";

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
    const projectFile = request.url.match(/^\/(projects\/(?:img\/)?[\w-]+\.(html|jpg))$/);
    const entry = paths.get(request.url)
      ?? (projectFile && [projectFile[1], projectFile[2] === "html" ? "text/html; charset=utf-8" : "image/jpeg"]);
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

// The four own projects are the ones a recruiter asks follow-up questions about, so each needs its engineering decisions on the site.
const projectPages = new Map([
  ["Taken：終端機、Git、資料庫與文件在同一個視窗", "taken"],
  ["max-type 與 tg-type：本機語音輸入與免切換的中英輸入法", "typing"],
  ["Kodama：替 AI 助理保存有出處的記憶", "kodama"],
  ["OMP Home：讓 AI 寫程式照規矩交付", "omp-home"],
]);

test("each own project has a page with its architecture, decisions and lessons", async t => {
  const server = await servePortfolio();
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const home = await (await fetch(`${origin}/`)).text();
  const section = (page, id) => page.match(new RegExp(`<section id="${id}">([\\s\\S]*?)</section>`))?.[1];
  const entries = html => [...(html ?? "").matchAll(/<li><div><h3>([^<]+)<\/h3>[\s\S]*?<\/div><p>([\s\S]*?)<\/p><\/li>/g)];

  for (const [title, slug] of projectPages) {
    const [card] = home.match(new RegExp(`<article class="project">(?:(?!</article>)[\\s\\S])*<h3>${title}</h3>[\\s\\S]*?</article>`)) ?? [];
    assert.match(card, new RegExp(`<a class="project__more" href="projects/${slug}\\.html">`), `${title}: the homepage card should link to its project page`);

    const response = await fetch(`${origin}/projects/${slug}.html`);
    assert.equal(response.status, 200, `${slug}: project page`);
    const page = await response.text();
    assert.match(page, new RegExp(`<h1>${title}</h1>`));
    assert.deepEqual([...page.matchAll(/<section id="([\w-]+)">/g)].map(([, id]) => id),
      ["arch", "why", "flow", "measure", "learned", "screens", "limits"], `${slug}: sections`);

    const decisions = entries(section(page, "why"));
    assert.ok(decisions.length >= 3, `${slug}: 為什麼這樣做 needs at least three decisions, has ${decisions.length}`);
    for (const [, decision, reason] of decisions) assert.ok(reason.replace(/<[^>]+>/g, "").length >= 20, `${slug}: 「${decision}」 has no reason`);
    assert.ok(entries(section(page, "learned")).length >= 3, `${slug}: 學到的 needs at least three lessons`);
    assert.match(section(page, "measure"), /<table>[\s\S]*<td/, `${slug}: 量測 needs a table`);
    assert.match(section(page, "limits"), /<li>/, `${slug}: 沒做到的 needs at least one limit`);

    const figures = [...page.matchAll(/<img src="(img\/[\w-]+\.jpg)" alt="([^"]*)"/g)];
    assert.match(section(page, "arch"), /<img src="img\//, `${slug}: 架構 needs a diagram`);
    for (const [, src, alt] of figures) {
      assert.ok(alt.length >= 8, `${slug}: ${src} needs a description`);
      const image = await fetch(`${origin}/projects/${src}`);
      assert.equal(image.status, 200, `${slug}: ${src}`);
      assert.ok((await image.arrayBuffer()).byteLength > 10_000, `${slug}: ${src} is not a real picture`);
    }
    assert.match(page, /<a href="\.\.\/">← 王博生 Max Wang<\/a>/);
    assert.match(page, /<a href="\.\.\/resume\/max-wang-resume\.pdf">履歷 PDF ↓<\/a>/);
  }
});

test("committed project pages match their project documents", async () => {
  for (const slug of PROJECT_SLUGS) {
    assert.equal(await readFile(`projects/${slug}.html`, "utf8"), renderProjectPage(readProject(slug)), `${slug}: rerun node scripts/build-projects.mjs`);
  }
});

test("a project document that only lists features cannot be built", async () => {
  const taken = await readFile("projects/taken.md", "utf8");
  const replaceSection = (id, body) => taken.replace(new RegExp(`(## [^\\n]* \\{#${id}\\}\\n)[\\s\\S]*?(?=\\n## |$)`), `$1${body}`);

  assert.throws(() => parseProject(replaceSection("why", "\n- 終端機\n- Git\n- 資料庫\n")), /為什麼這樣做 needs at least three decisions, has 0/);
  assert.throws(() => parseProject(replaceSection("why", "\n### 獨立常駐程式\n\n有做。\n\n### 留白\n\n有做。\n\n### 畫布\n\n有做。\n")), /「獨立常駐程式」 needs its reason/);
  assert.throws(() => parseProject(replaceSection("arch", "\n終端機由獨立的常駐程式持有。\n")), /架構 needs a diagram/);
  assert.throws(() => parseProject(taken.replace(/\n## 學到的 \{#learned\}\n[\s\S]*?(?=\n## )/, "")), /project sections must be/);
});

test("published project documents carry no private references or dead links", async () => {
  const sources = (await readdir("projects/sources")).sort();
  const linked = PROJECT_SLUGS.flatMap(slug => (readProject(slug).meta.sources ?? "").split(",").map(name => name.trim()).filter(Boolean));
  assert.deepEqual(sources, linked.sort(), "every published source is linked from its project page");

  // Commit ids (bare or quoted), private repositories, host addresses and local paths stay out of the public site.
  const privateReference = /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b|github\.com\/s724959099\/(?!max-personal-site)|\b\d{1,3}(?:\.\d{1,3}){3}\b|阿里雲|東京主機|\/Users\/|~\/|nba05/;
  for (const file of [...sources.map(name => join("projects/sources", name)), ...PROJECT_SLUGS.map(slug => `projects/${slug}.md`)]) {
    const text = await readFile(file, "utf8");
    assert.doesNotMatch(text, privateReference, file);
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)/g)) {
      if (!/^(?:https?:|mailto:|#)/.test(target)) await assert.doesNotReject(access(join(file, "..", target)), `${file}: ${target}`);
    }
  }
});

test("resume PDF is searchable and built from the current resume and project documents", async () => {
  const pdf = (await readFile("resume/max-wang-resume.pdf")).toString("latin1");

  const targets = [...pdf.matchAll(/begincmap[\s\S]*?endcmap/g)].flatMap(([map]) => map.match(/\[[^\]]*\]/g) ?? []).join("");
  assert.match(targets, /<[0-9A-F]{4}>/i, "The PDF should carry glyph-to-text maps");
  // Radical look-alikes (U+2E80–U+2FDF) render like 工、生、用 but break search and copy.
  assert.deepEqual(targets.match(/<2(?:E[89A-F]|F[0-9A-D])[0-9A-F]>/gi) ?? [], []);

  assert.match(pdf.slice(-200), new RegExp(`% resume-source-sha256 ${pdfSourceDigest()}`), "rerun node scripts/resume-pdf.mjs");
  const figures = new Set(PROJECT_SLUGS.flatMap(slug => readProject(slug).sections.flatMap(({ blocks }) =>
    blocks.filter(block => block.type === "figures").flatMap(block => block.items.map(({ src }) => src)))));
  assert.equal(pdf.match(/\/Subtype \/Image/g)?.length, figures.size, "every project figure is embedded in the PDF");
});

test("resume converter rejects Markdown it would print verbatim", () => {
  const frontMatter = "---\ntitle: 王博生\nsubtitle: 工程師\n---\n\n";
  assert.match(renderResumeHtml(`${frontMatter}## 經歷\n\n==十年==開發，[信箱](mailto:a@b.c)\n\n- 一項\n`), /<h2>經歷<\/h2>\n<p><mark>十年<\/mark>開發，<a href="mailto:a@b\.c">信箱<\/a><\/p>[\s\S]*<ul>\n<li>一項<\/li>\n<\/ul>/);
  for (const unsupported of ["# 大標", "#### 小標", "**粗體**字", "1. 編號", "  - 縮排", "| 表 | 格 |", "> 引用", "`code`"]) {
    assert.throws(() => renderResumeHtml(`${frontMatter}${unsupported}\n`), /line 6/, unsupported);
  }
});
