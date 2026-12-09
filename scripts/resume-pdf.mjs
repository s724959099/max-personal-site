// Converts resume/max-wang-resume.md plus the four project documents to a white-paper PDF with wkhtmltopdf.
// Usage: node scripts/resume-pdf.mjs [input.md] [output.pdf]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PROJECT_SLUGS, readProject, renderFacts, renderInline, renderSections } from "./project-doc.mjs";

const SITE = "https://s724959099.github.io/max-personal-site/";

// wkhtmltopdf's WebKit has no CSS custom properties, so the tokens live here.
const color = { ink: "#222", muted: "#555", rule: "#999", hair: "#ddd", accent: "#0a6b5e", mark: "#d9efe9", code: "#f3f3ef" };
const space = { xs: "4px", sm: "8px", md: "12px", lg: "16px", xl: "24px" };
const type = { title: "22pt", chapter: "18pt", section: "14pt", entry: "11.5pt", body: "11pt", table: "10pt", small: "9pt" };
const mono = 'Menlo, "PingFang TC", monospace';

const css = `
body { font-family: "PingFang TC", "Heiti TC", sans-serif; font-size: ${type.body}; line-height: 1.6; color: ${color.ink}; margin: 0; }
/* wkhtmltopdf only maps the bold keyword to PingFang Semibold; numeric weights fall back to Regular. */
h1, h2, h3 { font-weight: bold; }
h1 { font-size: ${type.title}; margin: 0; }
h2 { font-size: ${type.section}; border-bottom: 1px solid ${color.rule}; padding-bottom: ${space.xs}; margin-top: ${space.xl}; }
h3 { font-size: ${type.entry}; margin: ${space.lg} 0 ${space.xs}; }
p, li { margin: ${space.xs} 0; }
mark { background: ${color.mark}; }
a { color: ${color.accent}; }
.sub { color: ${color.muted}; margin: ${space.xs} 0 ${space.md}; }
.keep { page-break-inside: avoid; }

.chapter { page-break-before: always; }
.chapter__label { color: ${color.muted}; font-size: ${type.small}; margin: 0; }
.chapter h1 { font-size: ${type.chapter}; }
.chapter h3 { display: inline; margin: 0; }
.chapter time, .chapter figcaption, .facts dt, .facts small { color: ${color.muted}; font-size: ${type.small}; }
.chapter time { margin-left: ${space.sm}; }
.lede { font-size: ${type.entry}; }
.facts { margin: ${space.md} 0; }
.facts div { display: inline-block; width: 24%; vertical-align: top; }
.facts dd { margin: 0; font-weight: bold; }
.facts small { display: block; font-weight: normal; }
.ledger { margin: 0; padding: 0; list-style: none; }
.ledger li { margin: ${space.md} 0; page-break-inside: avoid; }
.points { margin: 0; }
figure { margin: ${space.md} 0; page-break-inside: avoid; }
figure.narrow { width: 62%; }
figure img { display: block; width: 100%; }
.pair figure { display: inline-block; width: 49%; vertical-align: top; }
table { width: 100%; margin: ${space.sm} 0; border-collapse: collapse; font-size: ${type.table}; page-break-inside: avoid; }
th, td { padding: ${space.xs} ${space.sm} ${space.xs} 0; border-bottom: 1px solid ${color.hair}; text-align: left; vertical-align: top; }
pre { padding: ${space.sm}; background: ${color.code}; font: ${type.small} ${mono}; white-space: pre-wrap; page-break-inside: avoid; }
code { font-family: ${mono}; font-size: ${type.table}; }
`;

const escapeHtml = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inline(text) {
  return escapeHtml(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/==(.+?)==/g, "<mark>$1</mark>");
}

const unsupported = /^(?:#|\s+\S|\* |\d+\. |>|\||!\[)|\*\*|`/;

/**
 * Renders the Markdown subset the resume uses: front matter, ## and ### headings, paragraphs, flat lists, links, ==marks==.
 * Anything else would be printed verbatim, so it throws with the line number instead.
 */
export function renderResumeHtml(markdown) {
  const frontMatter = markdown.match(/^---\n([\s\S]*?)\n---\n/);
  if (!frontMatter) throw new Error("resume needs front matter with title and subtitle");
  const meta = Object.fromEntries(frontMatter[1].split("\n").map(line => {
    const at = line.indexOf(":");
    return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  }));
  if (!meta.title || !meta.subtitle) throw new Error("resume front matter needs title and subtitle");

  const blocks = [];
  let items = null;
  const bodyStart = frontMatter[0].split("\n").length;
  for (const [index, line] of markdown.slice(frontMatter[0].length).split("\n").entries()) {
    const heading = line.match(/^(#{2,3}) (.+)$/);
    if (heading) {
      items = null;
      blocks.push({ heading: true, html: `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>` });
    } else if (line.startsWith("- ")) {
      if (!items) blocks.push({ items: items = [] });
      items.push(`<li>${inline(line.slice(2))}</li>`);
    } else if (unsupported.test(line)) {
      throw new Error(`unsupported Markdown at line ${bodyStart + index}: ${line}`);
    } else {
      items = null;
      if (line.trim()) blocks.push({ html: `<p>${inline(line)}</p>` });
    }
  }

  const html = block => block.items ? `<ul>\n${block.items.join("\n")}\n</ul>` : block.html;
  const out = [`<h1>${inline(meta.title)}</h1>`, `<p class="sub">${inline(meta.subtitle)}</p>`];
  for (let start = 0; start < blocks.length; start++) {
    if (!blocks[start].heading) {
      out.push(html(blocks[start]));
      continue;
    }
    // wkhtmltopdf ignores page-break-after, so a run of headings stays on one page with the first block it introduces.
    let end = start;
    while (end + 1 < blocks.length && blocks[end].heading) end++;
    out.push(`<div class="keep">\n${blocks.slice(start, end + 1).map(html).join("\n")}\n</div>`);
    start = end;
  }
  return `<!doctype html><meta charset="utf-8"><style>${css}</style>${out.join("\n")}`;
}

/** The four project chapters that follow the resume, each on a new page; pictures are read from `imageBase`. */
export function renderProjectChapters(imageBase) {
  return PROJECT_SLUGS.map((slug, index) => {
    const { meta, facts, sections } = readProject(slug);
    const page = `${SITE}projects/${slug}.html`;
    return `<div class="chapter">
<p class="chapter__label">專案說明 ${index + 1} ／ ${PROJECT_SLUGS.length}</p>
<h1>${renderInline(meta.title)}</h1>
<p class="sub">${renderInline(meta.meta)}</p>
<p class="lede">${renderInline(meta.lede)}</p>
${renderFacts(facts)}
${renderSections(sections, imageBase, true)}
<p class="sub">網頁版：<a href="${page}">${page}</a></p>
</div>`;
  }).join("\n");
}

/** Digest of every text and picture the PDF is built from, so a PDF built from older sources can be told apart. */
export function pdfSourceDigest(resumePath = "resume/max-wang-resume.md") {
  const hash = createHash("sha256").update(readFileSync(resumePath));
  for (const slug of PROJECT_SLUGS) {
    const markdown = readFileSync(`projects/${slug}.md`, "utf8");
    hash.update(markdown);
    for (const [, image] of markdown.matchAll(/\]\((img\/[\w-]+\.jpg) /g)) hash.update(readFileSync(`projects/${image}`));
  }
  return hash.digest("hex");
}

/**
 * wkhtmltopdf maps PingFang glyphs such as 工 and 生 to look-alike radical code points (U+2E80–U+2FDF),
 * so the page looks right but search and copy return the wrong characters.
 * Rewrites those glyph-to-text array entries to the real ideograph; same byte length, so PDF offsets stay valid.
 */
function repairTextLayer(pdf) {
  const ideograph = (token, hex) => {
    const text = String.fromCharCode(parseInt(hex, 16)).normalize("NFKC");
    if (text.length !== 1 || text.charCodeAt(0) === parseInt(hex, 16)) throw new Error(`no ideograph for radical U+${hex}`);
    return `<${text.charCodeAt(0).toString(16).toUpperCase()}>`;
  };
  return pdf.replace(/begincmap[\s\S]*?endcmap/g, map =>
    map.replace(/\[[^\]]*\]/g, targets => targets.replace(/<(2(?:E[89A-F]|F[0-9A-D])[0-9A-F])>/gi, ideograph)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const input = process.argv[2] ?? "resume/max-wang-resume.md";
  const output = process.argv[3] ?? "resume/max-wang-resume.pdf";
  const dir = mkdtempSync(join(tmpdir(), "resume-pdf-"));
  try {
    const html = join(dir, "resume.html");
    writeFileSync(html, renderResumeHtml(readFileSync(input, "utf8")) + renderProjectChapters(`${pathToFileURL(resolve("projects")).href}/`));
    execFileSync("wkhtmltopdf", [
      "-q", "--page-size", "A4", "--encoding", "utf-8", "--enable-local-file-access",
      "--margin-top", "16mm", "--margin-bottom", "16mm", "--margin-left", "18mm", "--margin-right", "18mm",
      html, output,
    ], { stdio: "inherit" });
    // The trailing comment lets the test tell a PDF built from older sources apart from a current one.
    const stamp = `% resume-source-sha256 ${pdfSourceDigest(input)}\n`;
    writeFileSync(output, Buffer.from(repairTextLayer(readFileSync(output, "latin1")) + stamp, "latin1"));
    console.log(output);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
