// Servidor estático do export web (rotas do expo-router caem no index.html)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const [raiz, porta] = process.argv.slice(2);
const tipos = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".ttf": "font/ttf", ".png": "image/png", ".json": "application/json", ".ico": "image/x-icon"};
http.createServer((q, r) => {
  const base = path.resolve(raiz);
  let f = path.resolve(base, "." + decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (!f.startsWith(base)) { r.writeHead(403); r.end(); return; }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(base, "index.html");
  r.writeHead(200, {"content-type": tipos[path.extname(f)] || "application/octet-stream"});
  fs.createReadStream(f).pipe(r);
}).listen(+porta);
