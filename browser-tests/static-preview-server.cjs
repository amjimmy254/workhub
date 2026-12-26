"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "public");
const port = Number(process.env.PORT || 4173);
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  } catch {
    res.writeHead(400).end("Bad request");
    return;
  }
  const relative = pathname === "/" ? "index.html" : pathname.slice(1);
  let target = path.resolve(root, relative);
  if (target !== root && !target.startsWith(root + path.sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  fs.stat(target, (statError, stat) => {
    if (statError && !path.extname(target)) target += ".html";
    else if (!statError && stat.isDirectory()) target = path.join(target, "index.html");
    fs.readFile(target, (readError, data) => {
      if (readError) {
        res.writeHead(readError.code === "ENOENT" ? 404 : 500).end("Not found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": contentTypes[path.extname(target).toLowerCase()] || "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      });
      res.end(data);
    });
  });
}).listen(port, "127.0.0.1", () => {
  process.stdout.write("WORKHUB public preview listening on 127.0.0.1:" + port + "\n");
});
