// Plataforma: versão web (npm run build, publicada no GitHub Pages). É a do navegador (web.js) e, servida num site,
// funciona sem internet depois da primeira visita (sw.js, gerado pelo vite.config.js) e pede ao navegador para não
// apagar os jogos salvos quando faltar espaço. Os apps de Android e iPhone são o apps/mobile (Expo).
import * as web from "./web.js";

export const {nativo, armazem, salvarArquivoNativo, telaLigada, vibrar, aoVoltar} = web;

function modoOffline() {
  if (!window.isSecureContext || !("serviceWorker" in navigator) || !document.querySelector('link[rel="manifest"]')) return;
  addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(e => console.warn("sem modo offline", e));
    navigator.storage?.persist?.().catch(() => {});
  }, {once: true});
}
export function iniciarApp(start) {
  modoOffline();
  return web.iniciarApp(start);
}
