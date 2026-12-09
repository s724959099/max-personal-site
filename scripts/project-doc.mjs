// Parses projects/<slug>.md, the one source the project page and the PDF chapter are both rendered from.
import { readFileSync } from "node:fs";

/** Homepage order; the PDF chapters follow it. */
export const PROJECT_SLUGS = ["taken", "typing", "kodama", "omp-home"];

/** Every project page answers the same seven questions, in this order. */
export const SECTION_IDS = ["arch", "why", "flow", "measure", "learned", "screens", "limits"];

export const escapeHtml = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function renderInline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/==(.+?)==/g, "<mark>$1</mark>");
}

const IMAGE = /^!\[([^\]]+)\]\((img\/[\w-]+\.jpg) "([^"]+)"\)( \{narrow\})?$/;

/**
 * Reads the Markdown subset a project document uses and returns its blocks per section.
 * A document missing a section, an architecture diagram or the reasons behind its decisions throws,
 * so a page that only lists features cannot be built.
 */
export function parseProject(markdown) {
  const frontMatter = markdown.match(/^---\n([\s\S]*?)\n---\n/);
  if (!frontMatter) throw new Error("project needs front matter");
  const meta = Object.fromEntries(frontMatter[1].split("\n").map(line => {
    const at = line.indexOf(":");
    return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  }));
  for (const key of ["title", "number", "meta", "lede"]) if (!meta[key]) throw new Error(`project front matter needs ${key}`);

  const facts = [];
  const sections = [];
  const lines = markdown.slice(frontMatter[0].length).split("\n");
  const firstLine = frontMatter[0].split("\n").length;
  const fail = (index, line) => { throw new Error(`unsupported Markdown at line ${firstLine + index}: ${line}`); };
  let blocks = null;
  let open = null;
  const push = (type, value) => {
    if (open?.type !== type) blocks.push(open = { type, items: [] });
    open.items.push(value);
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const heading = line.match(/^## (.+) \{#([\w-]+)\}$/);
    if (heading) {
      sections.push({ id: heading[2], title: heading[1], blocks: blocks = [] });
      open = null;
    } else if (!blocks) {
      const fact = line.match(/^- ([^｜]+)｜([^｜]+)｜(.+)$/);
      if (fact) facts.push({ label: fact[1], value: fact[2], note: fact[3] });
      else if (line.trim()) fail(index, line);
    } else if (line.startsWith("### ")) {
      const [title, when] = line.slice(4).split("｜");
      push("ledger", { title, when, body: [] });
    } else if (line.startsWith("```")) {
      const end = lines.indexOf("```", index + 1);
      if (end < 0) fail(index, line);
      blocks.push(open = { type: "pre", text: lines.slice(index + 1, end).join("\n") });
      index = end;
    } else if (IMAGE.test(line)) {
      const [, alt, src, caption, narrow] = line.match(IMAGE);
      push("figures", { alt, src, caption, narrow: Boolean(narrow) });
    } else if (line.startsWith("|")) {
      const cells = line.slice(1, -1).split("|").map(cell => cell.trim());
      if (!line.endsWith("|")) fail(index, line);
      if (!cells.every(cell => /^-+$/.test(cell))) push("table", cells);
    } else if (line.startsWith("- ")) {
      push("list", line.slice(2));
    } else if (!line.trim()) {
      if (open?.type !== "ledger") open = null;
    } else if (/^(?:#|\s|\* |\d+\. |>|!\[)|\*\*/.test(line)) {
      fail(index, line);
    } else if (open?.type === "ledger") {
      open.items.at(-1).body.push(line);
    } else {
      blocks.push(open = { type: "paragraph", text: line });
    }
  }

  const ids = sections.map(section => section.id);
  if (ids.join() !== SECTION_IDS.join()) throw new Error(`project sections must be ${SECTION_IDS.join(", ")}; got ${ids.join(", ")}`);
  const empty = sections.find(section => !section.blocks.length);
  if (empty) throw new Error(`${empty.title} has no content`);
  const of = (id, type) => sections.find(section => section.id === id).blocks.filter(block => block.type === type);
  if (!of("arch", "figures").length) throw new Error("架構 needs a diagram");
  const decisions = of("why", "ledger").flatMap(block => block.items);
  if (decisions.length < 3) throw new Error(`為什麼這樣做 needs at least three decisions, has ${decisions.length}`);
  for (const entry of [...decisions, ...of("learned", "ledger").flatMap(block => block.items)]) {
    if (entry.body.join("").length < 20) throw new Error(`「${entry.title}」 needs its reason`);
  }
  if (of("learned", "ledger").flatMap(block => block.items).length < 3) throw new Error("學到的 needs at least three lessons");
  if (!of("measure", "table").length) throw new Error("量測 needs a table");
  if (!of("limits", "list").length) throw new Error("沒做到的 needs at least one limit");
  if (facts.length !== 4) throw new Error(`project needs four facts, has ${facts.length}`);
  return { meta, facts, sections };
}

function renderBlock(block, imageBase) {
  if (block.type === "paragraph") return `<p>${renderInline(block.text)}</p>`;
  if (block.type === "pre") return `<pre>${escapeHtml(block.text)}</pre>`;
  if (block.type === "list") return `<ul class="points">\n${block.items.map(item => `<li>${renderInline(item)}</li>`).join("\n")}\n</ul>`;
  if (block.type === "ledger") {
    return `<ol class="ledger">\n${block.items.map(({ title, when, body }) =>
      `<li><div><h3>${renderInline(title)}</h3>${when ? `<time>${escapeHtml(when)}</time>` : ""}</div><p>${renderInline(body.join(""))}</p></li>`).join("\n")}\n</ol>`;
  }
  if (block.type === "table") {
    const [head, ...rows] = block.items;
    const row = (cells, tag) => `<tr>${cells.map(cell => `<${tag}>${renderInline(cell)}</${tag}>`).join("")}</tr>`;
    return `<table>\n<thead>${row(head, "th")}</thead>\n<tbody>\n${rows.map(cells => row(cells, "td")).join("\n")}\n</tbody>\n</table>`;
  }
  const figures = block.items.map(({ alt, src, caption, narrow }) =>
    `<figure${narrow ? ' class="narrow"' : ""}><img src="${imageBase}${src}" alt="${escapeHtml(alt)}"><figcaption>${renderInline(caption)}</figcaption></figure>`);
  return figures.length === 2 ? `<div class="pair">\n${figures.join("\n")}\n</div>` : figures.join("\n");
}

export const renderFacts = facts => `<dl class="facts">\n${facts.map(({ label, value, note }) =>
  `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)} <small>${escapeHtml(note)}</small></dd></div>`).join("\n")}\n</dl>`;

/**
 * The seven sections as HTML; `imageBase` is prefixed to every picture so the PDF can point at local files.
 * `keepHeading` boxes each heading with the block it introduces (for a list, its first item) in `.keep`,
 * because wkhtmltopdf ignores page-break-after and would leave a heading alone at the foot of a page.
 */
export const renderSections = (sections, imageBase = "", keepHeading = false) => sections.map(({ id, title, blocks }) => {
  const heading = `<h2>${renderInline(title)}</h2>`;
  const render = block => renderBlock(block, imageBase);
  if (!keepHeading) return `<section id="${id}">\n${heading}\n${blocks.map(render).join("\n")}\n</section>`;
  const [first, ...rest] = blocks;
  const splits = (first.type === "list" || first.type === "ledger") && first.items.length > 1;
  const lead = splits ? { ...first, items: first.items.slice(0, 1) } : first;
  const tail = splits ? [{ ...first, items: first.items.slice(1) }, ...rest] : rest;
  return `<section id="${id}">\n<div class="keep">\n${heading}\n${render(lead)}\n</div>\n${tail.map(render).join("\n")}\n</section>`;
}).join("\n");

export const readProject = slug => parseProject(readFileSync(`projects/${slug}.md`, "utf8"));
