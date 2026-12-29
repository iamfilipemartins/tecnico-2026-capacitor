// O som da partida no navegador e no artefato (Web Audio): cria os sons de @jogo/cena3d/sons, toca cada um na hora e mantém a torcida ao
// fundo. O que toca e quando vem de @jogo/cena3d/trilha, por quem chama. Vem ligado; a escolha fica no aparelho, e não na carreira.
import {armazem} from "@plataforma";
import {NOMES} from "@dados";
import {SONS, TAXA, criarSom} from "@jogo/cena3d/sons";

const CHAVE = `${NOMES.id}-som`, Contexto = globalThis.AudioContext || globalThis.webkitAudioContext;
/** o aparelho toca sons */
export const temSom = !!Contexto;
const le = () => { try { return armazem.getItem(CHAVE) !== "0"; } catch { return true; } };
let ligado = le(), ctx = null, saida = null, chao = null, volta = null, quer = 0, criando = false, cedo = [];
const ondas = {}, prontos = {}, tocando = new Set();
export const somLigado = () => temSom && ligado;

/** prepara o som, num toque da pessoa (o navegador só deixa tocar depois de um) */
export function acordaSom() {
  if (!somLigado()) return;
  if (!ctx) {
    // num iPhone, o som do jogo respeita a chave de silencioso e não interrompe a música
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; ctx = new Contexto(); } catch { return; }
    // tudo passa por um limitador, para o gol em cima da torcida não estourar
    const teto = ctx.createDynamicsCompressor(); teto.threshold.value = -10; teto.knee.value = 8; teto.ratio.value = 8; teto.attack.value = 0.003; teto.release.value = 0.2; teto.connect(ctx.destination);
    saida = ctx.createGain(); saida.gain.value = 0.9; saida.connect(teto); chao = ctx.createGain(); chao.gain.value = 0; chao.connect(saida); ctx.onstatechange = () => { if (ctx.state === "running") atrasados(); };
  }
  aqueceSom();
  if (ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {});
}
/** cria os sons aos pedaços, quando a tela está à toa (não precisa de um toque) */
export function aqueceSom() {
  if (criando || !somLigado()) return; criando = true;
  const espera = window.requestIdleCallback ? f => requestIdleCallback(f, {timeout: 300}) : f => setTimeout(() => f({timeRemaining: () => 8}), 16), fila = ["toque", "chute", "apito", "apitao", "torcida", "gol", "uuh", "luva", "trave"].filter(n => SONS.includes(n));
  let faz = null, nome = "";
  const anda = d => {
    do {
      if (!faz) { nome = fila.shift(); if (!nome) return; faz = criarSom(nome); }
      const r = faz.next(); if (r.done) { ondas[nome] = r.value; faz = null; atrasados(); }
    } while (d.timeRemaining() > 4);
    espera(anda);
  };
  espera(anda);
}
function pronto(nome) {
  if (!prontos[nome] && ondas[nome]) { const o = ondas[nome], b = prontos[nome] = ctx.createBuffer(1, o.length, TAXA); b.copyToChannel(o, 0); delete ondas[nome]; }
  return prontos[nome];
}
// o que foi pedido antes de o som estar pronto (o primeiro apito) ainda toca, se faz pouco tempo
function atrasados() { if (ctx?.state !== "running") return; const l = cedo; cedo = []; for (const {x, quando} of l) if (performance.now() - quando < 1500) toca([x], quando); poeFundo(); }
/** toca os sons da lista (trilha.ts) */
export function toca(l, quando = performance.now()) {
  if (!somLigado() || !ctx) return;
  for (const x of l) {
    const {som, vol, tom = 1, em = 0} = x, b = ctx.state === "running" ? pronto(som) : null; if (!b) { cedo.push({x, quando}); if (cedo.length > 8) cedo.shift(); continue; } const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = tom; g.gain.value = vol; s.connect(g).connect(saida);
    tocando.add(s); s.onended = () => { tocando.delete(s); g.disconnect(); }; s.start(ctx.currentTime + em / 1000);
  }
}
/** a torcida ao fundo, no volume vol (0: silêncio); muda aos poucos */
export function fundo(vol) { if (vol ? Math.abs(vol - quer) < 0.012 : !quer) return; quer = vol; poeFundo(); }
function poeFundo() {
  if (!ctx) return; const v = somLigado() ? quer : 0;
  if (v && !volta && pronto("torcida")) { volta = ctx.createBufferSource(); volta.buffer = prontos.torcida; volta.loop = true; volta.connect(chao); volta.start(0, Math.random() * 8); }
  chao.gain.setTargetAtTime(v, ctx.currentTime, v > chao.gain.value ? 0.35 : 0.5);
}
/** silêncio já: os sons no meio param, e a torcida também */
export function cala() {
  quer = 0; cedo = []; if (!ctx) return; const t = ctx.currentTime; chao.gain.cancelScheduledValues(t); chao.gain.setTargetAtTime(0, t, 0.04);
  for (const s of tocando) { try { s.stop(); } catch { /* já parou */ } } tocando.clear();
}
/** liga ou desliga, e guarda a escolha no aparelho */
export function ligaSom(v) { if (!v) cala(); ligado = v; try { armazem.setItem(CHAVE, v ? "1" : "0"); } catch { /* sem onde guardar: vale até fechar */ } if (v) { acordaSom(); poeFundo(); } }
// fora da tela (outra aba, celular bloqueado), silêncio
if (temSom) document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (somLigado()) ctx.resume().catch(() => {}); });
/** para conferir (testes): o que já foi criado e o que toca agora */
export const estadoDoSom = () => ({ligado: somLigado(), estado: ctx?.state ?? null, criados: [...new Set([...Object.keys(ondas), ...Object.keys(prontos)])], tocando: tocando.size, fundo: quer, volume: chao?.gain.value ?? 0});
