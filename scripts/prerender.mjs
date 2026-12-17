// Post-build step: writes a static HTML copy of each public page so that
// search crawlers (which don't run JavaScript) see a title, canonical,
// description, H1, text and internal links. React replaces this content
// as soon as the app loads.
// Config: scripts/prerender.config.json
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const config = JSON.parse(readFileSync(join(root, "scripts/prerender.config.json"), "utf8"));
const template = readFileSync(join(dist, "index.html"), "utf8");

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function setTag(html, re, tag) {
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

function render(page) {
  const url = config.site.replace(/\/$/, "") + (page.path === "/" ? "/" : page.path);
  let html = template;
  html = setTag(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`);
  html = setTag(html, /<meta\s+name="description"[^>]*>/, `<meta name="description" content="${esc(page.description)}" />`);
  html = setTag(html, /<link\s+rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(url)}" />`);
  html = html.replace(/<meta\s+property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(url)}" />`);
  html = html.replace(/<meta\s+property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(page.title)}" />`);
  html = html.replace(/<meta\s+property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(page.description)}" />`);
  html = html.replace(/<meta\s+(name|property)="twitter:title"[^>]*>/, `<meta $1="twitter:title" content="${esc(page.title)}" />`);
  html = html.replace(/<meta\s+(name|property)="twitter:description"[^>]*>/, `<meta $1="twitter:description" content="${esc(page.description)}" />`);

  const nav = config.nav
    .filter((l) => l.href !== page.path)
    .map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`)
    .join(" · ");
  const body = (page.text || []).map((p) => `<p>${esc(p)}</p>`).join("\n        ");
  const items = (page.items || []).length
    ? `<ul>${page.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`
    : "";
  const content = `<div style="max-width:760px;margin:0 auto;padding:96px 24px;font-family:sans-serif;line-height:1.6">
      <header><nav>${nav}</nav></header>
      <main>
        <h1>${esc(page.h1)}</h1>
        ${body}
        ${items}
      </main>
    </div>`;
  html = html.replace(/<div id="root"><\/div>/, `<div id="root">${content}</div>`);
  if (!html.includes(content)) throw new Error(`#root not found for ${page.path}`);

  const out = page.path === "/" ? join(dist, "index.html") : join(dist, page.path.replace(/^\//, ""), "index.html");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`prerendered ${page.path}`);
}

// Write sub-pages first: they all start from the untouched index.html.
for (const page of config.pages.filter((p) => p.path !== "/")) render(page);
for (const page of config.pages.filter((p) => p.path === "/")) render(page);
