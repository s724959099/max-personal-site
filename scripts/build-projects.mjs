// Renders projects/<slug>.md into the static project pages GitHub Pages serves.
// Usage: node scripts/build-projects.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PROJECT_SLUGS, escapeHtml, readProject, renderFacts, renderInline, renderSections } from "./project-doc.mjs";

const SOURCE_BASE = "https://github.com/s724959099/max-personal-site/blob/main/projects/sources/";
/** The homepage lists nine projects; the breadcrumb says where this one sits. */
const PROJECT_COUNT = "09";

const css = `
  :root {
    --canvas: #b9cbc2; --white-ink: #fbfaf3; --ink: #13212d; --ink-soft: #29404a; --muted: #3f5c58;
    --line: #78948b; --accent-dark: #176957; --mark: #cfe8df; --code: #eef2ea;
    --xs: 4px; --sm: 8px; --md: 12px; --lg: 16px; --xl: 24px; --2xl: 32px; --3xl: 48px;
    --radius-sm: 4px; --toc: 200px; --narrow: 560px; --measure: 44em;
    --display: "Iowan Old Style", "Baskerville", "Noto Serif TC", Georgia, serif;
    --body: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang TC", "Noto Sans TC", sans-serif;
    --mono: ui-monospace, "SF Mono", Menlo, monospace;
    --hair: .5px solid color-mix(in srgb, var(--line) 72%, transparent);
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; scroll-padding-top: var(--xl); }
  body { margin: 0; background: var(--canvas); color: var(--ink); font-family: var(--body); line-height: 1.6; }
  h1, h2, h3, p, ul, ol, figure, dl, dd, pre { margin: 0; }
  h1, h2, h3 { font-weight: 400; text-wrap: balance; }
  ul, ol { padding: 0; list-style: none; }
  a { color: inherit; }
  a:focus-visible { outline: 2px solid var(--accent-dark); outline-offset: 2px; }
  .page { width: min(calc(100% - var(--2xl)), 1440px); margin: 0 auto; padding: 0 var(--xl) var(--3xl); background: var(--white-ink); }
  .crumb { display: flex; justify-content: space-between; padding: var(--xl) 0 var(--lg); border-bottom: 1px solid var(--ink); color: var(--muted); font-size: 12px; }
  .crumb a, .source a { text-decoration: none; border-bottom: .5px solid var(--accent-dark); }
  .hero { display: grid; grid-template-columns: 78px minmax(0, 1fr); gap: var(--lg); padding: var(--2xl) 0; border-bottom: var(--hair); }
  .hero__number { color: var(--accent-dark); font: 400 46px / .9 var(--display); letter-spacing: -.04em; }
  .hero h1 { font: 400 clamp(30px, 4vw, 48px) / 1.05 var(--display); letter-spacing: -.04em; }
  .hero__meta { margin-top: var(--sm); color: var(--muted); font-size: 12px; }
  .hero__lede { max-width: 40em; margin-top: var(--lg); font: 400 19px / 1.55 var(--display); }
  .facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--lg); margin-top: var(--xl); }
  .facts dt { color: var(--muted); font-size: 12px; }
  .facts dd { font: 400 26px / 1.1 var(--display); font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
  .facts small { display: block; margin-top: var(--xs); color: var(--ink-soft); font: 400 12px / 1.4 var(--body); letter-spacing: 0; }
  .layout { display: grid; grid-template-columns: var(--toc) minmax(0, 1fr); gap: var(--3xl); }
  .toc { position: sticky; top: var(--xl); align-self: start; padding-top: var(--3xl); font-size: 13px; }
  .toc li { padding: var(--sm) 0; border-bottom: var(--hair); }
  .toc a { display: flex; justify-content: space-between; gap: var(--sm); color: var(--ink-soft); text-decoration: none; }
  .toc a span { color: var(--muted); font-variant-numeric: tabular-nums; }
  .toc a:hover { color: var(--accent-dark); }
  section { padding-top: var(--3xl); }
  section > h2 { padding-bottom: var(--md); border-bottom: .5px solid var(--ink); font: 400 30px / 1.1 var(--display); letter-spacing: -.035em; }
  section > p { max-width: var(--measure); margin-top: var(--lg); color: var(--ink-soft); font-size: 15px; }
  mark { background: var(--mark); color: inherit; }
  code { padding: 0 var(--xs); border-radius: var(--radius-sm); background: var(--code); font: 13px var(--mono); }
  pre { margin-top: var(--lg); padding: var(--lg); overflow-x: auto; border: var(--hair); border-radius: var(--radius-sm); background: var(--code); font: 13px / 1.6 var(--mono); }
  figure { margin-top: var(--xl); }
  figure.narrow { max-width: var(--narrow); }
  figure a { display: block; }
  figure img { display: block; width: 100%; height: auto; border: var(--hair); border-radius: var(--radius-sm); }
  figcaption { margin-top: var(--sm); color: var(--muted); font-size: 12px; }
  .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--xl); align-items: start; }
  .points { margin-top: var(--md); }
  .points li { position: relative; max-width: var(--measure); padding: var(--xs) 0 var(--xs) var(--lg); color: var(--ink-soft); font-size: 14px; }
  .points li::before { position: absolute; left: 0; color: var(--accent-dark); content: "—"; }
  .ledger { counter-reset: row; }
  .ledger li { display: grid; grid-template-columns: 40px minmax(180px, .7fr) minmax(0, 1.3fr); gap: var(--lg); align-items: baseline; padding: var(--lg) 0; border-bottom: var(--hair); }
  .ledger li::before { counter-increment: row; content: counter(row, decimal-leading-zero); color: var(--accent-dark); font: 400 18px / 1 var(--display); }
  .ledger h3 { font: 400 19px / 1.25 var(--display); }
  .ledger p { color: var(--ink-soft); font-size: 14px; }
  .ledger time { display: block; margin-top: var(--xs); color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
  .table { margin-top: var(--lg); overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
  th, td { padding: var(--md) var(--lg) var(--md) 0; border-bottom: var(--hair); text-align: left; vertical-align: baseline; }
  th { color: var(--accent-dark); font-size: 12px; font-weight: 500; }
  .source { display: flex; justify-content: space-between; gap: var(--xl); margin-top: var(--3xl); padding-top: var(--xl); border-top: .5px solid var(--ink); color: var(--muted); font-size: 12px; }
  .source nav { display: flex; flex-wrap: wrap; gap: var(--lg); }
  @media (max-width: 900px) {
    .page { padding: 0 var(--lg) var(--2xl); }
    .layout { grid-template-columns: minmax(0, 1fr); }
    .toc { position: static; padding-top: var(--xl); }
    .toc ol { display: flex; flex-wrap: wrap; gap: var(--xs) var(--lg); }
    .toc li { border-bottom: 0; }
    .toc a span { display: none; }
    .hero { grid-template-columns: 52px minmax(0, 1fr); }
    .facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .pair { grid-template-columns: minmax(0, 1fr); }
    .ledger li { grid-template-columns: 32px minmax(0, 1fr); }
    .ledger li > p { grid-column: 2; }
    .source { flex-direction: column; }
  }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
`;

/** The whole static page for one project. */
export function renderProjectPage({ meta, facts, sections }) {
  const toc = sections.map(({ id, title }, index) =>
    `<li><a href="#${id}">${renderInline(title.split("：")[0])}<span>${String(index + 1).padStart(2, "0")}</span></a></li>`).join("\n");
  const sources = (meta.sources ?? "").split(",").map(name => name.trim()).filter(Boolean)
    .map(name => `<a href="${SOURCE_BASE}${name}">讀專案原稿 ↗</a>`);
  const body = renderSections(sections).replace(/<table>[\s\S]*?<\/table>/g, table => `<div class="table">${table}</div>`)
    // Diagrams are too dense for a phone-width column, so each picture opens at full size.
    .replace(/<img src="([^"]+)"[^>]*>/g, (image, src) => `<a href="${src}">${image}</a>`);
  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderInline(meta.title)}｜王博生 Max Wang</title>
<meta name="description" content="${escapeHtml(meta.lede.replace(/==/g, ""))}">
<style>${css}</style>
</head>
<body>
<main class="page">
<nav class="crumb" aria-label="位置"><a href="../">← 王博生 Max Wang</a><span>專案 ${meta.number} ／ ${PROJECT_COUNT}</span></nav>
<header class="hero">
<span class="hero__number">${meta.number}</span>
<div>
<h1>${renderInline(meta.title)}</h1>
<p class="hero__meta">${renderInline(meta.meta)}</p>
<p class="hero__lede">${renderInline(meta.lede)}</p>
${renderFacts(facts)}
</div>
</header>
<div class="layout">
<nav class="toc" aria-label="章節">
<ol>
${toc}
</ol>
</nav>
<div>
${body}
<footer class="source">
<span>${sources.length ? "這頁整理自專案原稿，數字的量測條件寫在原稿。" : "這頁整理自專案的規格與決策紀錄。"}</span>
<nav aria-label="延伸閱讀">${[...sources, '<a href="../resume/max-wang-resume.pdf">履歷 PDF ↓</a>'].join("\n")}</nav>
</footer>
</div>
</div>
</main>
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const slug of PROJECT_SLUGS) {
    writeFileSync(`projects/${slug}.html`, renderProjectPage(readProject(slug)));
    console.log(`projects/${slug}.html`);
  }
}
