// File checks for the Shannon Street site. No browser and no network.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = readdirSync(root, { recursive: true }).map(String).filter(f => f.endsWith(".html"));
const pages = Object.fromEntries(files.map(f => [normalize(f), readFileSync(join(root, f), "utf8")]));
const fails = [];
for (const [name, html] of Object.entries(pages)) {
  const bad = m => fails.push(`${name}: ${m}`);
  for (const w of ["<script", "<form", "<iframe", "noindex", "todo", "lorem"]) if (html.toLowerCase().includes(w)) bad(`found ${w}`);
  for (const [m] of html.matchAll(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi)) if (m !== "j.n.hauk@gmail.com") bad(`unexpected email ${m}`);
  if (/\b\d{3}[-. )]+\d{3}[-. ]+\d{4}\b/.test(html)) bad("found a phone number");
  if ((html.match(/<h1/g) || []).length !== 1) bad("needs exactly one h1");
  for (const [, src] of html.matchAll(/(?:src=|<link[^>]*href=)"([^"]+)"/g))
    if (src.includes("//") || !existsSync(join(root, dirname(name), src))) bad(`bad asset ${src}`);
  for (const [, href] of html.matchAll(/<a[^>]*href="([^"]+)"/g)) {
    if (/^(mailto|https):/.test(href)) continue;
    const [target, anchor] = href.split("#");
    const page = pages[target ? normalize(join(dirname(name), target)) : name];
    if (!page || (anchor && !page.includes(`id="${anchor}"`))) bad(`broken link ${href}`);
  }
  if (name.startsWith("notes") && !pages["index.html"].includes(name.replaceAll("\\", "/"))) bad("not listed on the home page");
}
console.log(fails.join("\n") || `site checks passed (${files.length} pages)`);
process.exit(fails.length ? 1 : 0);
