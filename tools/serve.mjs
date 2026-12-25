// Local preview only: node tools/serve.mjs, then open http://localhost:4178
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
const types = { html: "text/html; charset=utf-8", css: "text/css", svg: "image/svg+xml", webp: "image/webp", png: "image/png", mp4: "video/mp4", webm: "video/webm" };
createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname.replace(/\/$/, "/index.html");
  const type = types[path.split(".").pop()];
  try {
    if (!type) throw 0;
    const body = await readFile(fileURLToPath(new URL("." + path, root)));
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(body);
  } catch { res.writeHead(404).end("Not found"); }
}).listen(4178, "127.0.0.1");
