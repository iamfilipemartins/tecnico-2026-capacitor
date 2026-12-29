// O som da partida no app (expo-audio): toca os sons de assets/som (os da versão web, gravados por scripts/sons.mjs) e mantém a torcida
// ao fundo. O que toca e quando vem de @jogo/cena3d/trilha, por quem chama. Vem ligado; a escolha fica no aparelho, e não na carreira.
// Respeita o modo silencioso do aparelho e toca junto com a música de outro app, sem a interromper. Versão web: som.js
import {createAudioPlayer, setAudioModeAsync, type AudioPlayer} from "expo-audio";
import {NOMES} from "@dados";
import {DURA, SONS, type NomeSom} from "@jogo/cena3d/sons";
import type {Toca} from "@jogo/cena3d/trilha";
import {armazem} from "./armazem";

const CHAVE = `${NOMES.id}-som`;
// quantos de cada um podem soar ao mesmo tempo. A torcida são dois, meia volta um do outro: se um aparelho engasga na emenda, o outro cobre
const ARQ: Record<NomeSom, {arq: number; quantos: number}> = {
  torcida: {arq: require("../../assets/som/torcida.wav"), quantos: 2}, gol: {arq: require("../../assets/som/gol.wav"), quantos: 1},
  uuh: {arq: require("../../assets/som/uuh.wav"), quantos: 2}, toque: {arq: require("../../assets/som/toque.wav"), quantos: 3},
  chute: {arq: require("../../assets/som/chute.wav"), quantos: 2}, luva: {arq: require("../../assets/som/luva.wav"), quantos: 1},
  trave: {arq: require("../../assets/som/trave.wav"), quantos: 1}, apito: {arq: require("../../assets/som/apito.wav"), quantos: 2},
  apitao: {arq: require("../../assets/som/apitao.wav"), quantos: 1}
};
/** o volume de tudo: com folga, para o gol em cima da torcida não estourar (aqui não há limitador) */
const MESTRE = 0.8, METADE = Math.SQRT1_2;
interface Voz {p: AudioPlayer; /** até quando soa (ms) */ ate: number; volta?: ReturnType<typeof setTimeout>}
const vozes = new Map<NomeSom, Voz[]>(), esperando = new Set<ReturnType<typeof setTimeout>>();
let pronto = false, separou = false, quer = 0, vol = 0, rampa: ReturnType<typeof setInterval> | null = null, rola = false;

export const somLigado = () => armazem.getItem(CHAVE) !== "0";
const tenta = (f: () => unknown) => { try { const r = f(); if (r instanceof Promise) r.catch(() => {}); } catch { /* o aparelho não deixou: o jogo segue sem este som */ } };

/** as vozes de um som, criadas na primeira vez */
function vozesDe(nome: NomeSom): Voz[] {
  let l = vozes.get(nome); if (l) return l;
  l = []; vozes.set(nome, l); const {arq, quantos} = ARQ[nome];
  tenta(() => { for (let i = 0; i < quantos; i++) { const p = createAudioPlayer(arq, {updateInterval: 60000, keepAudioSessionActive: true}); if (nome === "torcida") { p.loop = true; p.volume = 0; } l.push({p, ate: 0}); } });
  return l;
}
/** prepara o som (no toque que começa a partida): o modo do aparelho e as vozes, uma por vez, para a tela não engasgar */
export function acordaSom() {
  if (pronto || !somLigado()) return; pronto = true;
  tenta(() => setAudioModeAsync({playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false, allowsRecording: false}));
  const fila = [...SONS].reverse(), anda = () => { const nome = fila.pop(); if (!nome) return; vozesDe(nome); setTimeout(anda, 40); }; anda();
}
// a voz volta ao começo assim que acaba, para o próximo toque sair na hora
function rebobina(v: Voz) { clearTimeout(v.volta); v.ate = 0; tenta(() => v.p.pause()); tenta(() => v.p.seekTo(0)); }
function soa({som, vol: q}: Toca) {
  if (!somLigado()) return; const agora = performance.now(), v = vozesDe(som).reduce<Voz | null>((a, b) => !a || b.ate < a.ate ? b : a, null); if (!v) return;
  if (v.ate > agora) rebobina(v);
  v.ate = agora + DURA[som]; tenta(() => { v.p.volume = Math.min(1, q * MESTRE); v.p.play(); }); clearTimeout(v.volta); v.volta = setTimeout(() => rebobina(v), DURA[som] + 60);
}
/** toca os sons da lista (trilha.ts) */
export function toca(l: readonly Toca[]) {
  if (!somLigado()) return; acordaSom();
  for (const x of l) { if (!x.em) { soa(x); continue; } const k = setTimeout(() => { esperando.delete(k); soa(x); }, x.em); esperando.add(k); }
}
const naTorcida = (f: (p: AudioPlayer) => void) => { for (const v of vozesDe("torcida")) tenta(() => f(v.p)); };
/** a torcida ao fundo, no volume q (0: silêncio); muda aos poucos */
export function fundo(q: number) { if (q ? Math.abs(q - quer) < 0.012 : !quer) return; quer = q; poeFundo(); }
function poeFundo() {
  const alvo = () => somLigado() ? quer * MESTRE * METADE : 0; if (rampa || (!alvo() && !rola)) return;
  acordaSom(); if (!rola) { rola = true; naTorcida(p => p.play()); }
  if (!separou) { separou = true; setTimeout(() => { const b = vozesDe("torcida")[1]; if (b) tenta(() => b.p.seekTo(DURA.torcida / 2000)); }, 700); }  // (já carregada)
  rampa = setInterval(() => {
    const a = alvo(); vol += (a - vol) * (a > vol ? 0.2 : 0.14); const chegou = Math.abs(a - vol) < 0.004; if (chegou) vol = a;
    naTorcida(p => { p.volume = vol; }); if (!chegou) return; if (rampa) clearInterval(rampa); rampa = null; if (!a) { rola = false; naTorcida(p => p.pause()); }
  }, 70);
}
/** silêncio já: os sons no meio param, e a torcida também. tudo: mesmo o que o aparelho retomou por conta (na volta do segundo plano) */
export function cala(tudo = false) {
  quer = vol = 0; for (const k of esperando) clearTimeout(k); esperando.clear(); if (rampa) clearInterval(rampa); rampa = null; if (!pronto) return;
  for (const [nome, l] of vozes) if (nome !== "torcida") for (const v of l) if (v.ate) rebobina(v);
  if (rola || tudo) naTorcida(p => { p.volume = 0; p.pause(); }); rola = false;
}
/** liga ou desliga, e guarda a escolha no aparelho */
export function ligaSom(v: boolean) { const q = quer; if (!v) cala(); quer = q; armazem.setItem(CHAVE, v ? "1" : "0"); if (v) poeFundo(); }
