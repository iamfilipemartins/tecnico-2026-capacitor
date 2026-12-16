// Plataforma: app (Capacitor, Android e iOS). Fora do app (npm run dev no navegador) usa a plataforma web.
//  - armazenamento: os jogos ficam em arquivos na pasta do app (o localStorage do WebView tem limite pequeno e o sistema
//    pode limpá-lo). O jogo lê tudo para a memória ao abrir e grava em segundo plano; cada gravação vai primeiro para um
//    arquivo .tmp e só depois substitui o anterior, então um app fechado no meio nunca estraga o jogo salvo;
//  - "Salvar jogo" grava o arquivo .json e abre o menu de compartilhar (Arquivos, Drive, WhatsApp…);
//  - tela sempre ligada durante o jogo ao vivo, vibração nos gols do seu jogo e botão voltar do Android.
import {Capacitor, SystemBars, SystemBarsStyle} from "@capacitor/core";
import {App} from "@capacitor/app";
import {Directory, Encoding, Filesystem} from "@capacitor/filesystem";
import {Share} from "@capacitor/share";
import {Haptics, ImpactStyle} from "@capacitor/haptics";
import {SplashScreen} from "@capacitor/splash-screen";
import {KeepAwake} from "@capacitor-community/keep-awake";
import * as web from "./web.js";

export const nativo = Capacitor.isNativePlatform();
const PASTA = "jogos", DIR = Directory.Data;
const mem = new Map(), pend = new Map();
let timer = 0, fila = Promise.resolve();
const caminho = k => `${PASTA}/${encodeURIComponent(k)}.txt`;

export const armazem = !nativo ? web.armazem : {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { v = String(v); mem.set(k, v); pend.set(k, v); agendar(); },
  removeItem: k => { mem.delete(k); pend.set(k, null); agendar(); }
};
function agendar() { clearTimeout(timer); timer = setTimeout(gravarPendentes, 400); }
// grava o que mudou (uma gravação por vez, na ordem)
export function gravarPendentes() {
  clearTimeout(timer); timer = 0;
  const xs = [...pend]; pend.clear();
  if (xs.length) fila = fila.then(() => gravar(xs)).catch(e => console.warn("falha ao gravar o jogo", e));
  return fila;
}
async function gravar(xs) {
  for (const [k, v] of xs) {
    const arq = caminho(k);
    if (v == null) { await Filesystem.deleteFile({path: arq, directory: DIR}).catch(() => {}); continue; }
    await Filesystem.writeFile({path: arq + ".tmp", data: v, directory: DIR, encoding: Encoding.UTF8, recursive: true});
    await Filesystem.deleteFile({path: arq, directory: DIR}).catch(() => {});
    await Filesystem.rename({from: arq + ".tmp", to: arq, directory: DIR});
  }
}
// lê os jogos salvos para a memória. Um .tmp sem o arquivo final é uma gravação que chegou a terminar antes de o app
// fechar (o anterior já tinha sido apagado): vale ele. Um .tmp ao lado do arquivo final é sobra de gravação interrompida.
async function hidratar() {
  let nomes;
  try { nomes = (await Filesystem.readdir({path: PASTA, directory: DIR})).files.map(f => f.name); } catch (_) { return; }
  await Promise.all(nomes.map(async n => {
    const tmp = n.endsWith(".txt.tmp"), fim = tmp ? n.slice(0, -4) : n;
    if (!fim.endsWith(".txt")) return;
    if (tmp && nomes.includes(fim)) { await Filesystem.deleteFile({path: `${PASTA}/${n}`, directory: DIR}).catch(() => {}); return; }
    try {
      const r = await Filesystem.readFile({path: `${PASTA}/${n}`, directory: DIR, encoding: Encoding.UTF8});
      const k = decodeURIComponent(fim.slice(0, -4));
      mem.set(k, r.data);
      if (tmp) pend.set(k, r.data);
    } catch (_) {}
  }));
  gravarPendentes();
}

export async function salvarArquivoNativo(nome, blob) {
  if (!nativo) return null;
  try {
    const {uri} = await Filesystem.writeFile({path: nome, data: await blob.text(), directory: Directory.Cache, encoding: Encoding.UTF8});
    await Share.share({title: nome, dialogTitle: "Guardar o jogo", files: [uri]});
    return `Arquivo “${nome}” pronto: ele foi para onde você escolheu (Arquivos, Drive, WhatsApp…).`;
  } catch (e) {
    return /cancel/i.test(String(e?.message || e)) ? "O arquivo não foi compartilhado (cancelado). O jogo ficou na lista de jogos salvos."
      : "Não deu para gerar o arquivo agora. O jogo ficou na lista de jogos salvos.";
  }
}

let acordado = false;
export function telaLigada(on) {
  if (!nativo || on === acordado) return;
  acordado = on;
  (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => {});
}
export function vibrar() { if (nativo) Haptics.impact({style: ImpactStyle.Medium}).catch(() => {}); }

let voltar = null;
export function aoVoltar(fn) { voltar = fn; }

// versão web (npm run build servido num site, como o GitHub Pages): funciona sem internet depois da primeira visita
// e pede ao navegador para não apagar os jogos salvos quando faltar espaço
function versaoWeb() {
  if (!window.isSecureContext || !("serviceWorker" in navigator) || !document.querySelector('link[rel="manifest"]')) return;
  addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(e => console.warn("sem modo offline", e));
    navigator.storage?.persist?.().catch(() => {});
  }, {once: true});
}
export async function iniciarApp(start) {
  if (!nativo) { versaoWeb(); return web.iniciarApp(start); }
  await hidratar();
  SystemBars.setStyle({style: SystemBarsStyle.Dark}).catch(() => {});  // texto claro sobre o cabeçalho verde-escuro
  App.addListener("pause", () => { gravarPendentes(); });
  // voltar do Android: fecha o que está por cima; sem nada para fechar, deixa o app em segundo plano
  App.addListener("backButton", () => { if (!(voltar && voltar())) App.minimizeApp(); });
  start({});
  SplashScreen.hide().catch(() => {});
}
