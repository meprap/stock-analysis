import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat, watch } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchFenegosidaGold } from "./nepal-gold-proxy.mjs";

const root = resolve(fileURLToPath(import.meta.url), "..", "..");
const port = Number(process.env.PORT ?? process.argv[2] ?? 8000);

const sassScss = join(root, "assets/scss/app.scss");
const sassCss = join(root, "assets/css/app.css");
const nodeBin = process.execPath;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".map": "application/json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

// Live-reload clients (Server-Sent Events).
const clients = new Set();

function broadcastReload() {
  const payload = "data: reload\n\n";
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

function compileScss() {
  const result = spawnSync(
    nodeBin,
    [
      join(root, "node_modules/sass/sass.js"),
      "assets/scss/app.scss",
      "assets/css/app.css",
      "--style",
      "expanded",
      "--load-path=node_modules",
      "--no-source-map",
      "--quiet-deps",
    ],
    { cwd: root, encoding: "utf8" }
  );
  if (result.error) {
    console.error("SCSS compile error:", result.error.message);
    return;
  }
  if (result.stderr && result.stderr.trim()) {
    // Filter out the known @import deprecation notices; surface real errors.
    const lines = result.stderr
      .split("\n")
      .filter((l) => !l.includes("DEPRECATION WARNING [import]"))
      .filter((l) => !l.includes("More info and automated migrator"))
      .filter((l) => !l.includes("https://sass-lang.com/d/import"))
      .filter((l) => !l.includes("╷") && !l.includes("│") && !l.includes("╵"))
      .filter((l) => !l.includes("root stylesheet"))
      .filter((l) => !l.includes("WARNING:") && !l.includes("repetitive") && !l.includes("verbose mode"))
      .filter((l) => l.trim());
    if (lines.length) console.error(lines.join("\n"));
  }
}

// Compile once at startup so CSS is fresh on first load.
compileScss();

// Watch source files and reload + recompile SCSS on change.
let debounceTimer = null;

// fs/promises.watch returns an AsyncIterable; consume it.
(async () => {
  for await (const event of watch(root, { recursive: true, persistent: true })) {
    const { filename, eventType } = event;
    if (!filename) continue;
    const name = String(filename);
    const isSrc =
      name.endsWith(".scss") ||
      name.endsWith(".css") ||
      name.endsWith(".html") ||
      name.endsWith(".js") ||
      name.endsWith(".mjs");
    if (!isSrc) continue;

    if (name.endsWith(".scss")) compileScss();

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      console.log(`[live-reload] ${eventType}: ${name}`);
      broadcastReload();
    }, 150);
  }
})().catch((err) => console.error("Watcher error:", err));

function injectReloadScript(html) {
  const script =
    '<script>(()=>{try{const es=new EventSource("/__reload__");es.onmessage=()=>{location.reload();};es.onerror=()=>es.close();}catch(e){}})();</script>';
  if (html.includes("</head>")) {
    return html.replace("</head>", script + "</head>");
  }
  if (html.includes("</body>")) {
    return html.replace("</body>", script + "</body>");
  }
  return html + script;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/__reload__") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
      });
      res.write(": connected\n\n");
      clients.add(res);
      req.on("close", () => clients.delete(res));
      req.on("error", () => clients.delete(res));
      return;
    }
    if (pathname === "/api/nepal-gold") {
      try {
        const payload = await fetchFenegosidaGold();
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(JSON.stringify(payload));
      } catch {
        res.writeHead(502, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(JSON.stringify({ error: "Unable to fetch FENEGOSIDA gold rate" }));
      }
      return;
    }
    if (pathname.endsWith("/")) pathname += "index.html";

    let filePath = normalize(join(root, pathname));
    if (!filePath.startsWith(root + sep) && filePath !== root) {
      res.writeHead(403).end("Forbidden");
      return;
    }

    let fileStat = await stat(filePath).catch(() => null);
    if (fileStat?.isDirectory()) {
      const indexPath = join(filePath, "index.html");
      fileStat = await stat(indexPath).catch(() => null);
      if (fileStat) filePath = indexPath;
    }

    if (!fileStat?.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }

    const ext = extname(filePath).toLowerCase();
    let stream = createReadStream(filePath);

    if (ext === ".html") {
      // Buffer small HTML to inject the live-reload client.
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      let html = Buffer.concat(chunks).toString("utf8");
      html = injectReloadScript(html);
      res.writeHead(200, {
        "Content-Type": mimeTypes[ext] ?? "application/octet-stream",
        "Content-Length": Buffer.byteLength(html),
        "Cache-Control": "no-cache",
      });
      res.end(html);
      return;
    }

    res.writeHead(200, {
      "Content-Type": mimeTypes[ext] ?? "application/octet-stream",
      "Content-Length": fileStat.size,
      "Cache-Control": "no-cache",
    });
    stream.pipe(res);
  } catch {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }).end("Server error");
  }
});

server.listen(port, () => {
  console.log(`Dev server with live reload running at http://localhost:${port}`);
});
