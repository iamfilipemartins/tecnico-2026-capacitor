// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {NOMES} from "@dados";
import {armazem} from "@plataforma";
import {BASE, G, S, setBASE} from "../estado.js";
import {compactar, descompactar} from "@jogo/motor/save/compactar";
import {lerBaseSalva} from "./jogos-salvos.js";

// ---------- salvar e carregar ----------
export const BASE0 = BASE;
export function salvar() {
  if (!G) return;
  G.t = Date.now();
  const c = compactar(G);
  try { armazem.setItem(`${NOMES.id}-meta`, c.meta); armazem.setItem(`${NOMES.id}-jog`, c.jog); armazem.setItem(`${NOMES.id}-base`, G.custom ? baseTxt() : ""); } catch (_) {}
  if (S.db && S.dbLido) { clearTimeout(S.timerSalvar); S.timerSalvar = setTimeout(() => { S.timerSalvar = 0; gravarDB(c); }, 500); }
  else mostrarSalvo(S.db ? S.statusSalvo || "Progresso salvo neste aparelho." : "Progresso salvo neste aparelho.");
}
// o texto do salvamento, também na tela aberta (aba Carreira, em Opções)
export function mostrarSalvo(t) { S.statusSalvo = t; const e = document.getElementById("stSalvo"); if (e) e.textContent = t; }
// fechou ou trocou de app logo depois de jogar: grava na conta na hora, sem esperar a pausa
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && S.timerSalvar && G && S.db && S.dbLido) { clearTimeout(S.timerSalvar); S.timerSalvar = 0; gravarDB(compactar(G)); } });
export const baseTxt = () => BASE.map(p => [p.c, p.n, p.num, p.pos, p.s, p.i ?? "", p.f, p.pot, p.hab.join("/"), ""].join(";")).join("\n");
// ---------- salvar na conta ----------
// Cada documento da conta aceita no máximo 256 KiB, e o jogo passa disso já na primeira temporada. Então ele vai compactado
// (gzip, em base64) e dividido em pedaços ("a0", "a1"...). Os pedaços alternam entre duas vagas (a e b), e o índice ("save")
// só passa a apontar para a vaga nova depois que todos os pedaços dela foram gravados: um salvamento interrompido (app fechado
// no meio) nunca estraga o anterior. Uma gravação por vez; se chegar outra no meio, só a mais recente é gravada depois.
export const PEDACO = 180000;
export let vagaDB = null, pendDB = null, gravandoDB = false;
export const esperar = ms => new Promise(r => setTimeout(r, ms));
export async function pacoteDB(x) {
  const bytes = new TextEncoder().encode(JSON.stringify({meta: x.c.meta, jog: x.c.jog, base: x.base}));
  if (window.CompressionStream) { try { return {z: 1, d: b64(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()))}; } catch (_) {} }
  return {z: 0, d: b64(bytes)};
}
export async function abrirPacote(z, d) {
  const u8 = unb64(d);
  return JSON.parse(z ? await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).text() : new TextDecoder().decode(u8));
}
// uma gravação, com uma nova tentativa se a conta estiver momentaneamente fora do ar
export async function gravarDoc(ref, data) { try { await ref.set(data); } catch (e) { if (e?.code !== "unavailable") throw e; await esperar(700 + Math.random() * 800); await ref.set(data); } }
export function gravarDB(c) {
  pendDB = {c, base: G.custom ? baseTxt() : "", t: G.t, clube: G.clube, temp: G.temp};
  mostrarSalvo("Salvando na sua conta…");
  if (!gravandoDB) lacoDB();
}
export async function lacoDB() {
  gravandoDB = true;
  const col = S.db.collection("data/users/" + S.uid);
  while (pendDB) {
    const x = pendDB; pendDB = null;
    try {
      const p = await pacoteDB(x), vaga = vagaDB === "a" ? "b" : "a", n = await gravarPedacos(col, "", vaga, p, x.t);
      await gravarDoc(col.doc("save"), {v: 2, t: x.t, gen: x.t, vaga, n, z: p.z, clube: x.clube, temp: x.temp});
      vagaDB = vaga;
      if (!pendDB) mostrarSalvo("Progresso salvo na sua conta.");
    } catch (e) { if (!pendDB) mostrarSalvo(e?.code === "quota_exceeded" ? "A conta está sem espaço para o jogo; ficou salvo neste aparelho. Salve um arquivo do jogo para garantir." : "Não consegui salvar na conta agora; ficou salvo neste aparelho e tento de novo na próxima jogada."); }
  }
  gravandoDB = false;
}
// os pedaços de um pacote: "<prefixo><vaga><i>", todos com a mesma marca (gen), para conferir na leitura
export async function gravarPedacos(col, pref, vaga, p, gen) {
  const n = Math.ceil(p.d.length / PEDACO) || 1;
  for (let i = 0; i < n; i++) await gravarDoc(col.doc(pref + vaga + i), {gen, i, d: p.d.slice(i * PEDACO, (i + 1) * PEDACO)});
  return n;
}
export async function lerPedacos(col, pref, h) {
  const ps = await Promise.all(Array.from({length: h.n}, (_, i) => col.doc(pref + h.vaga + i).get()));
  if (ps.some(p => !p.exists || p.data().gen !== h.gen)) throw new Error("O jogo salvo na conta está incompleto.");
  return abrirPacote(h.z, ps.map(p => p.data().d).join(""));
}
// lê o jogo da conta: o formato novo (índice + pedaços) ou o antigo (três documentos), para jogos salvos antes
export async function lerDB(col) {
  const h = await col.doc("save").get();
  if (h.exists && h.data().v === 2) {
    const x = h.data(), o = await lerPedacos(col, "", x);
    vagaDB = x.vaga;
    return {meta: o.meta, jog: o.jog, base: o.base || "", t: x.t};
  }
  const [m, j, b] = await Promise.all([col.doc("meta").get(), col.doc("jog").get(), col.doc("base").get()]);
  return m.exists && j.exists ? {meta: m.data().s, jog: j.data().s, base: b.exists ? b.data().s || "" : "", t: m.data().t || 0} : null;
}
export function carregarLocal() {
  try {
    const m = armazem.getItem(`${NOMES.id}-meta`), j = armazem.getItem(`${NOMES.id}-jog`), b = armazem.getItem(`${NOMES.id}-base`);
    if (!m || !j) return null;
    const base = b ? lerBaseSalva(b) : BASE0;
    const g = descompactar(m, j, base);
    if (g) { if (b) setBASE(base); }
    return g;
  } catch (_) { return null; }
}
// código para levar o jogo a outro aparelho: JSON do salvamento, compactado em gzip quando possível
export const b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = t => Uint8Array.from(atob(t.replace(/\s+/g, "")), c => c.charCodeAt(0));
