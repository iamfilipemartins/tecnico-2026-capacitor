// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {JOGO} from "../marca.js";
import {NOMES} from "@dados";
import {armazem, salvarArquivoNativo} from "@plataforma";
import {EM, G, S, setBASE, setG} from "../estado.js";
import {POS_STD, habDe} from "@jogo/motor/data/base";
import {compactar, descompactar} from "@jogo/motor/save/compactar";
import {$, sw} from "../ui/base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {abaPadrao, render} from "../ui/render.js";
import {pararRelogio, vv} from "../ui/vivo.js";
import {botaoAbrir} from "../ui/painel.js";
import {BASE0, abrirPacote, b64, baseTxt, carregarLocal, esperar, gravarDB, gravarDoc, gravarPedacos, lerDB, lerPedacos, mostrarSalvo, pacoteDB, salvar, unb64} from "./persistencia.js";

// ---------- carreiras e jogos salvos ----------
// "Salvar jogo" guarda a carreira na lista de jogos salvos (neste aparelho e na sua conta) e salva um arquivo nos arquivos do
// aparelho; "Abrir jogo salvo" mostra a lista para escolher. Trocar de jogo (abrir outro, começar um novo) guarda antes o atual
// na lista: nenhuma carreira se perde. Neste aparelho, cada jogo fica compactado em "tecnico-s-<código>"; na conta, em
// pedaços "s-<código>-<vaga><i>", com o índice no documento "lista".
export let listaConta = null, filaLista = Promise.resolve();
export const FASE_TXT = {playoff: "playoff", final: "final da Copa", fim: "fim da temporada"};
export const momentoJogo = x => x.fase === "liga" ? `Temporada ${x.temp}, rodada ${Math.min((x.rod || 0) + 1, 38)}` : x.fase === "mercado" ? `Pré-temporada ${x.temp + 1}` : `Temporada ${x.temp}, ${FASE_TXT[x.fase] || x.fase}`;
export const resumoJogo = g => ({cid: g.cid, clube: g.clube, temp: g.temp, fase: g.fase, rod: g.rod, t: g.t || Date.now()});
export const listaLocal = () => { try { return JSON.parse(armazem.getItem(`${NOMES.id}-lista`) || "[]"); } catch (_) { return []; } };
// as duas listas juntas: de cada carreira, a versão mais nova (e de onde ela vem)
export function listaJogos() {
  const m = new Map();
  for (const x of listaLocal()) m.set(x.cid, {...x, src: "local"});
  for (const x of listaConta || []) { const y = m.get(x.cid); if (!y || (x.t || 0) >= (y.t || 0)) m.set(x.cid, {...x, src: "conta", tambemLocal: !!y}); }
  return [...m.values()].sort((a, b) => (b.t || 0) - (a.t || 0));
}
// guarda um jogo na lista (uma gravação por vez)
export function guardarNaLista(g) { const c = compactar(g), base = g.custom ? baseTxt() : "", r = resumoJogo(g); return (filaLista = filaLista.then(() => gravarNaLista(c, base, r), () => gravarNaLista(c, base, r))); }
export async function gravarNaLista(c, base, r) {
  const p = await pacoteDB({c, base}); let local = false, conta = false;
  try { armazem.setItem(`${NOMES.id}-s-` + r.cid, JSON.stringify({z: p.z, d: p.d})); armazem.setItem(`${NOMES.id}-lista`, JSON.stringify(listaLocal().filter(x => x.cid !== r.cid).concat(r))); local = true; } catch (_) {}
  if (S.db && S.dbLido && listaConta) {
    try {
      const col = S.db.collection("data/users/" + S.uid), ant = listaConta.find(x => x.cid === r.cid), vaga = ant?.vaga === "a" ? "b" : "a", gen = Date.now();
      const n = await gravarPedacos(col, `s-${r.cid}-`, vaga, p, gen), nova = listaConta.filter(x => x.cid !== r.cid).concat({...r, vaga, n, z: p.z, gen});
      await gravarDoc(col.doc("lista"), {itens: nova}); listaConta = nova; conta = true;
    } catch (_) {}
  }
  return {local, conta};
}
export async function lerDaLista(x) {
  let o;
  if (x.src === "conta") o = await lerPedacos(S.db.collection("data/users/" + S.uid), `s-${x.cid}-`, x);
  else { const s = JSON.parse(armazem.getItem(`${NOMES.id}-s-` + x.cid) || "null"); if (!s) throw new Error("Esse jogo não está mais neste aparelho."); o = await abrirPacote(s.z, s.d); }
  const base = o.base ? lerBaseSalva(o.base) : BASE0, g = descompactar(o.meta, o.jog, base);
  if (!g) throw new Error("Não consegui abrir esse jogo (versão incompatível).");
  g.cid = x.cid;
  return {g, base};
}
export async function apagarDaLista(cid) {
  try { armazem.removeItem(`${NOMES.id}-s-` + cid); armazem.setItem(`${NOMES.id}-lista`, JSON.stringify(listaLocal().filter(x => x.cid !== cid))); } catch (_) {}
  const x = (listaConta || []).find(y => y.cid === cid);
  if (x && S.db && S.dbLido) {
    const col = S.db.collection("data/users/" + S.uid), nova = listaConta.filter(y => y.cid !== cid);
    await (filaLista = filaLista.then(() => gravarDoc(col.doc("lista"), {itens: nova}), () => gravarDoc(col.doc("lista"), {itens: nova})));
    listaConta = nova;
    for (const v of ["a", "b"]) for (let i = 0; i < Math.max(x.n || 1, 2); i++) col.doc(`s-${cid}-${v}${i}`).delete().catch(() => {});
  }
}
// troca o jogo atual por outro; o atual fica guardado na lista antes
export async function trocarJogo(g, base, aviso) {
  if (G && G.cid !== g.cid) await guardarNaLista(G);
  pararRelogio(); vv.pausa = "retomar"; vv.painel = false;
  setG(g); setBASE(base); S.trocando = false; S.regrasDe = null; S.listaVis = false; S.apagarCid = null; G.aviso = aviso;
  S.aba = abaPadrao(); salvar(); render(); scrollTo(0, 0);
}
export async function abrirDaLista(cid) {
  const msg = $("jogoMsg"), x = listaJogos().find(y => y.cid === cid); if (!x) return;
  try {
    if (msg) msg.textContent = "Abrindo…";
    const {g, base} = await lerDaLista(x);
    await trocarJogo(g, base, `Jogo aberto: carreira ${g.cid}, ${nomeC(g.clube)}, ${momentoJogo(g).toLowerCase()}.${G && G.cid !== g.cid ? " O jogo que estava aberto ficou na lista de jogos salvos." : ""}`);
  } catch (e) { if (msg) msg.textContent = e.message || "Não consegui abrir esse jogo."; }
}
// "Salvar jogo": na lista e num arquivo do aparelho
export async function salvarJogo() {
  const msg = $("jogoMsg"); if (!G) return "";
  salvar(); if (msg) msg.textContent = "Salvando…";
  const ja = listaJogos().some(x => x.cid === G.cid), r = await guardarNaLista(G), arq = await salvarArquivo();  // carreira já na lista: substitui o jogo salvo dela
  const onde = r.conta ? "na lista de jogos salvos (neste aparelho e na sua conta)" : r.local ? "na lista de jogos salvos deste aparelho" : "";
  const txt = `${onde ? `Carreira ${G.cid} ${ja ? "atualizada" : "salva"} ${onde}. ` : "Não consegui guardar na lista de jogos salvos. "}${arq}`;
  if (msg && msg.isConnected) msg.textContent = txt;
  if (S.listaVis) { const l = $("listaJogos"); if (l) l.outerHTML = listaHTML(); }
  return txt;
}
// botão de salvar ao lado do Jogar: o mesmo que "Salvar jogo" (lista e arquivo), com o resultado num aviso por cima da barra
export let salvandoRap = false, toastT = 0;
export const toast = (t, ms) => toastSalvo(t, ms);
export function toastSalvo(t, ms) {
  const e = $("salvoToast"); if (!e) return;
  clearTimeout(toastT); e.textContent = t; e.hidden = false;
  if (ms) toastT = setTimeout(() => { e.hidden = true; }, ms);
}
$("salvoToast").addEventListener("click", () => { clearTimeout(toastT); $("salvoToast").hidden = true; });
$("salvarRap").addEventListener("click", async () => {
  if (!G || salvandoRap || G.partida) return;
  const b = $("salvarRap"); salvandoRap = true; b.disabled = true; b.classList.add("salvando"); toastSalvo("Salvando…");
  try { toastSalvo(await salvarJogo() || "Jogo salvo.", 7000); }
  catch (e) { toastSalvo("Não deu para salvar agora. Tente de novo.", 6000); }
  finally { salvandoRap = false; b.disabled = false; b.classList.remove("salvando"); }
});
// confirmação para apagar: o que some (o jogo salvo da lista, aqui e na conta), o que fica (a carreira aberta, os arquivos)
export function confApagarHTML(x) {
  const onde = S.db && x.src !== "local" ? "deste aparelho e da sua conta" : "deste aparelho", aberta = G && x.cid === G.cid;
  return `<div class="sl-conf" role="alertdialog" aria-label="Confirmar: apagar jogo salvo"><p><b>Apagar este jogo salvo?</b> ${esc(nomeC(x.clube))}, ${esc(momentoJogo(x).replace(/^./, c => c.toLowerCase()))} (carreira ${esc(x.cid)}) sai da lista ${onde} e não dá para recuperar.` +
    `${aberta ? " É a carreira aberta: ela continua aberta e volta à lista quando você salvar de novo." : ""} Arquivos .json guardados no aparelho não são apagados.</p>` +
    `<div class="tools"><button type="button" data-slotno="1">Cancelar</button><button type="button" class="perigo" data-slotok="${esc(x.cid)}">Apagar</button></div></div>`;
}
// a lista na tela: cada carreira com o clube, o momento, o código e quando foi salva
export function listaHTML() {
  const xs = listaJogos(), hora = t => { const d = new Date(t); return `${d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"})}, ${d.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"})}`; };
  const linha = x => `<li class="slot"><div class="sl-i">${sw(x.clube)}<div><b>${esc(nomeC(x.clube))}</b><span>${esc(momentoJogo(x))}</span><small>Carreira ${esc(x.cid)} · salvo em ${hora(x.t)}${G && x.cid === G.cid ? " · é a carreira aberta" : ""}${S.db && x.src === "local" ? " · só neste aparelho" : ""}</small></div></div>` +
    (S.apagarCid === x.cid ? confApagarHTML(x) : `<div class="sl-b"><button type="button" class="pri" data-slot="${esc(x.cid)}">Abrir</button><button type="button" data-slotdel="${esc(x.cid)}">Apagar</button></div>`) + `</li>`;
  return `<div class="slots" id="listaJogos"><h3>Jogos salvos</h3>${xs.length ? `<ul class="sl">${xs.map(linha).join("")}</ul>` : `<p class="muted" style="margin:0">Nenhum jogo salvo ainda.${G ? " Toque em “Salvar jogo” para guardar esta carreira aqui." : ""}</p>`}` +
    `${S.db && !S.dbLido ? `<p class="muted">Buscando os jogos salvos na sua conta…</p>` : ""}<p class="muted" style="margin:12px 0 6px">De um arquivo do aparelho (salvo em outra versão ou em outro aparelho):</p><div class="tools">${botaoAbrir}</div></div>`;
}
// arquivo do jogo (.json, sem compactação: abre em qualquer navegador). O nome é só o código da carreira, sempre o mesmo:
// salvar de novo substitui o arquivo da carreira (o clube e o momento ficam dentro dele e na lista de jogos salvos)
export const nomeArquivo = () => `${JOGO.arquivo} ${G.cid}.json`;
export function arquivoDoJogo() {
  const c = compactar(G);
  return JSON.stringify({app: JOGO.arquivo, v: 1, carreira: G.cid, clube: G.clube, temporada: G.temp, t: Date.now(), meta: c.meta, jog: c.jog, base: G.custom ? baseTxt() : ""});
}
export let downloads;  // salvar arquivos no Claude (null quando esta tela não pode)
export async function salvarArquivo() {
  const nome = nomeArquivo(), dados = new Blob([arquivoDoJogo()], {type: "application/json"});
  const noApp = await salvarArquivoNativo(nome, dados); if (noApp) return noApp;  // app (Android, iOS): menu de compartilhar
  if (!window.claude) {  // versão sem internet: download comum do navegador
    const a = document.createElement("a"); a.href = URL.createObjectURL(dados); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    return `Arquivo “${nome}” salvo nos arquivos do aparelho (Downloads). Se o navegador criar uma cópia com “(1)” no nome, pode apagar a antiga.`;
  }
  try {
    if (downloads === undefined) downloads = await window.claude.use("downloads");
    if (!downloads) throw {code: "unavailable"};
    await downloads.save({filename: nome, data: dados});
    return `Arquivo “${nome}” salvo nos arquivos do aparelho. Se ele já estiver na pasta, escolha substituir.`;
  } catch (e) {
    const c = e?.code;
    return c === "declined" ? "O arquivo não foi salvo (cancelado)." : c === "rate_limited" ? "Já há um pedido para salvar arquivo aberto; tente de novo em instantes."
      : c === "host_unavailable" ? "O app do Claude neste aparelho não salva arquivos: o jogo ficou só na lista (para um arquivo, use o jogo no navegador ou um código)." : "Não deu para salvar o arquivo aqui (o jogo ficou na lista; para levar a outro aparelho, use um código).";
  }
}
export async function codigoDoJogo() {
  const c = compactar(G), bytes = new TextEncoder().encode(JSON.stringify({v: 1, meta: c.meta, jog: c.jog, base: G.custom ? baseTxt() : ""}));
  if (window.CompressionStream) {
    const z = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
    return "T26Z:" + b64(new Uint8Array(z));
  }
  return "T26J:" + b64(bytes);
}
// lê o arquivo do jogo (.json) ou um código (T26Z: compactado, T26J: sem compactação)
export async function lerCodigo(txt) {
  const t = String(txt || "").replace(/^\uFEFF/, "").trim(), tipo = t.slice(0, 5);
  const cortado = "O código está incompleto: parece que só uma parte foi copiada. Prefira o arquivo do jogo.";
  let json;
  if (t.startsWith("{")) json = t;
  else if (tipo === "T26Z:") {
    if (!window.DecompressionStream) throw new Error("Este navegador não abre o código compactado. Use o arquivo do jogo.");
    try { json = await new Response(new Blob([unb64(t.slice(5))]).stream().pipeThrough(new DecompressionStream("gzip"))).text(); } catch (_) { throw new Error(cortado); }
  } else if (tipo === "T26J:") { try { json = new TextDecoder().decode(unb64(t.slice(5))); } catch (_) { throw new Error(cortado); } }
  else throw new Error(t ? `Isso não parece um jogo salvo do ${JOGO.nome}.` : "Cole o código ou abra o arquivo do jogo.");
  let o; try { o = JSON.parse(json); } catch (_) { throw new Error(t.startsWith("{") ? "O arquivo está incompleto ou corrompido. Salve o jogo de novo." : cortado); }
  if (!o || typeof o.meta !== "string" || typeof o.jog !== "string") throw new Error(`Isso não parece um jogo salvo do ${JOGO.nome}.`);
  const base = o.base ? lerBaseSalva(o.base) : BASE0, g = descompactar(o.meta, o.jog, base);
  if (!g) throw new Error("Não consegui abrir esse jogo (versão incompatível).");
  return {g, base};
}
// lê o arquivo escolhido como texto; se file.text() falhar ou não existir, tenta pelo FileReader
export async function lerArquivo(f) {
  try { if (typeof f.text === "function") return await f.text(); } catch (_) {}
  return await new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => erro(r.error || new Error("falha na leitura")); r.readAsText(f); });
}
export async function carregarCodigo(txt) {
  const msg = $("jogoMsg");
  try {
    const {g, base} = await lerCodigo(txt), antes = G && G.cid !== g.cid;
    await trocarJogo(g, base, `Jogo carregado: carreira ${g.cid}, ${nomeC(g.clube)}, ${momentoJogo(g).toLowerCase()}.${antes ? " O jogo que estava aberto ficou na lista de jogos salvos." : ""}`);
  } catch (e) { if (msg) msg.textContent = e.message || "Não consegui ler esse código."; }
}
export function lerBaseSalva(b) { return b.split("\n").map(l => { const [c, n, num, pos, s, i, f, pot, c1, c2] = l.split(";"); return {c, n, num, pos: POS_STD[s] || pos, s, i: i === "" ? null : +i, f: +f, pot: +pot, hab: habDe(c1, c2)}; }); }
// conecta à conta: só grava nela depois de ler o que já está salvo (uma leitura que demora ou falha não quer dizer que não há
// nada salvo; gravar antes poderia apagar um jogo mais novo, de outro aparelho)
export async function conectarDB() {
  try {
    const [d, u] = await Promise.all([window.claude?.use?.("db"), window.claude?.use?.("user")]);
    if (!d || !u) return;
    const id = await u.id(); if (!id) return;
    S.db = d; S.uid = id;
    const col = S.db.collection("data/users/" + S.uid);
    if (!G) mostrarSalvo("Buscando o jogo salvo na sua conta…");
    let s = null, ok = false;
    for (let k = 0; k < 3 && !ok; k++) {
      try { s = await Promise.race([lerDB(col), esperar(20000).then(() => { throw new Error("demorou"); })]); ok = true; }
      catch (_) { if (k < 2) await esperar(1500 * (k + 1)); }
    }
    if (!ok) { mostrarSalvo("Não consegui ler o jogo salvo na sua conta agora: por enquanto, o progresso fica salvo só neste aparelho."); if (!G) render(); return; }
    try { const l = await col.doc("lista").get(); listaConta = l.exists ? l.data().itens || [] : []; } catch (_) { listaConta = null; }
    if (s) {
      const base = s.base ? lerBaseSalva(s.base) : BASE0, g = descompactar(s.meta, s.jog, base);
      if (g && (!G || (g.t || 0) > (G.t || 0))) { setG(g); setBASE(base); render(); }
      else if (!G && EM.salvoIncompat) render();
    }
    S.dbLido = true;
    if (G && (!s || (G.t || 0) > (s.t || 0))) gravarDB(compactar(G)); else mostrarSalvo(G ? "Progresso salvo na sua conta." : "");
    if (!G || S.trocando || S.listaVis) render();  // a lista de jogos salvos da conta chegou
  } catch (_) {}
}
export function start(data) {
  if (data && data.meta && data.jog) { try { const base = data.base ? lerBaseSalva(data.base) : BASE0; setG(descompactar(data.meta, data.jog, base)); if (G && data.base) setBASE(base); } catch (_) { setG(null); } }
  if (!G) setG(carregarLocal());
  S.statusSalvo = G ? "Progresso salvo neste aparelho." : "";
  render();
  window.claude?.hot?.snapshot?.(() => G ? {...compactar(G), base: G.custom ? baseTxt() : ""} : {});
  conectarDB();
}
