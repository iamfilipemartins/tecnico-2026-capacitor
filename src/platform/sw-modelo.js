// Service worker da versão web (GitHub Pages e "Adicionar à Tela de Início"). O vite.config.js gera o sw.js a partir
// deste modelo, preenchendo a lista de arquivos da build e o número da versão (os marcadores em CACHE e ARQUIVOS).
//  - instala: guarda todos os arquivos da build, então o jogo abre sem internet;
//  - a página (navegação) vem da rede quando há conexão, e do cache quando não há;
//  - os demais arquivos têm o hash no nome e nunca mudam: vêm do cache;
//  - uma build nova gera outro sw.js; o navegador troca o service worker e apaga o cache antigo.
// Os jogos salvos não passam por aqui: ficam no armazenamento do navegador.
const CACHE = "tecnico-2026-__VERSAO__";
const ARQUIVOS = __ARQUIVOS__;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", ...ARQUIVOS])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tecnico-2026-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put("./", copia)); }
      return res;
    }).catch(() => caches.match("./", {ignoreVary: true})));
    return;
  }
  e.respondWith(caches.match(r, {ignoreSearch: true, ignoreVary: true}).then(m => m || fetch(r)));
});
