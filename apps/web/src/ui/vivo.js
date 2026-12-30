// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {telaLigada} from "@plataforma";
import {G, S} from "../estado.js";
import {MINIMO, SUB, intervalo, papel} from "@jogo/motor/engine/partida";
import {EST, estDe, folegoSetor} from "@jogo/motor/engine/estrategia";
import {ladoDe, minhaPartida} from "@jogo/motor/engine/rodada";
import {jogosTemp} from "@jogo/motor/engine/financas";
import {abrirAoVivo, apitoFinal as apitoNoMotor, cartaoNarrador, casoNaTela, cenaNaTela, continuar as continuarNoMotor, deixa, efeitoTroca, encenando, festa, iniciarAoVivo, msPorMinuto, novoAoVivo, painelTrocas, parada, partidaNaTela, passo, trocaNaTela} from "@jogo/motor/aovivo";
import {placarDisputa} from "@jogo/motor/narrador";
import {$, NOMES_POS, qtd, swJogo} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {eventos, psHTML, render, topo} from "./render.js";
import {narrarVivo} from "./narrador.js";
import {escalacoesHTML, estatHTML, faixaNota, listaRes, mediaNota, virg} from "./resumos.js";
import {casoCobrou, casoHouve, casoSaiu, estVivoHTML, golNoPainel, painelVivo, paradaNoPainel, pararReplay, replayNaTela} from "./painel.js";
import {preparaPartida} from "./replay3d.js";
import {encenaNoCampo, noMeio, ondeEstao, perigoNoCampo, soltaCampo3D} from "./campinho3d.js";
import {lanceNoCampinho} from "@jogo/cena3d/palco";
import {REPLAY_GOL} from "@jogo/motor/data/base";
import {salvar} from "../save/persistencia.js";
import {campinhoHTML, campinhoNaTela} from "./campinho.js";
import {APITA, cabe, doPasso, eraDe, fundo as fundoDe} from "@jogo/cena3d/trilha";
import {acordaSom, cala, fundo, somLigado, temSom, toca} from "./som.js";

// ---------- partida ao vivo: cada minuto em MIN_MS, todos os jogos da A e da B ao mesmo tempo ----------
// As regras (relógio, pausas, festa do gol, disputa de pênaltis, apito final, trocas) estão no motor (@jogo/motor/aovivo);
// aqui ficam o desenho e os timers.
// estado da tela: o do motor (pausa, painel de trocas, selecionado, festa do gol, intervalo pendente) e o que é só desta
// tela: o relógio (timer) e o dedo na barra de controles (toque)
// chances: esta tela mostra as cenas das grandes chances (com a opção de replay que as inclui); onde: os lugares de todos no
// campinho, para a cena de um lance sair de quem está mais perto; noMeio: a bola ainda não saiu do meio-campo; encena: os lances podem
// acontecer no próprio campinho
export const vv = Object.assign(novoAoVivo(), {timer: 0, chances: true, onde: ondeEstao, noMeio, encena: encenaNoCampo});
export function iniciarRelogio() { pararRelogio(); telaLigada(true); iniciarAoVivo(vv); vv.timer = setInterval(tick, msPorMinuto(G)); if (minhaPartida(G)) { acordaSom(); if (!G.partida.min) somDoJogo(APITA); } }
export function pararRelogio() { clearInterval(vv.timer); vv.timer = 0; telaLigada(false); fundo(0); }
// ---------- o som: o que toca e em que volume está em @jogo/cena3d/trilha; aqui, quando se ouve ----------
/** toca os sons l do seu jogo: só na aba Jogo e com a bola rolando (em 4x, só o apito e o gol) */
export function somDoJogo(l) { if (l.length && G && S.aba === "jogo" && vv.pausa !== "manual") toca(cabe(G, l)); }
/** a torcida ao fundo acompanha o jogo: mais alta com o ataque perto do gol; na pausa e fora da aba Jogo, silêncio. Durante a cena de um
 *  lance, quem cuida dela é a cena (painel.js) */
export function ajustaFundo() {
  const P = G?.partida ? minhaPartida(G) : null; if (S.aba !== "jogo" || vv.pausa === "manual") return cala(); if (!P || !vv.timer || vv.pausa) return fundo(0);
  const agora = performance.now(); if (!cenaNaTela(vv, agora) && !encenando(vv, agora)) fundo(fundoDe(P, vv.gol && !vv.gol.rep && !vv.gol.caso && festa(vv, agora) ? 1 : +(perigoNoCampo() ?? $("vivoCampo")?.classList.contains("ataque") ?? false)));
}
export function continuar() { const era = vv.pausa; if (!continuarNoMotor(G, vv)) return; acordaSom(); if (era === "intervalo" || !G.partida.min) somDoJogo(APITA); if (!vv.timer) { vv.timer = setInterval(tick, msPorMinuto(G)); telaLigada(true); } atualizarVivo(); topo(G.clube); scrollTo(0, 0); }  // volta ao placar
// apito final: o motor fecha os jogos do dia; a tela para o relógio e mostra o resultado
export function apitoFinal() { apitoNoMotor(G, vv); fimNaTela(); }
export function fimNaTela() { pararRelogio(); clearTimeout(vv.golT); clearTimeout(vv.parT); pararReplay(); soltaCampo3D(); render(); salvar(); scrollTo(0, 0); }
// bolinhas da disputa: cada cobrança (converteu ou perdeu) e as que faltam até a 5ª
export function disputaHTML(P) {
  const feitas = {h: [], a: []}, n = placarDisputa(P);
  P.pen.seq.slice(0, P.penK).forEach(x => feitas[x[0]].push(x[2]));
  const tot = Math.max(5, feitas.h.length, feitas.a.length);
  const bolas = l => Array.from({length: tot}, (_, i) => i < feitas[l].length ? (feitas[l][i] ? '<i class="ok" title="converteu">✓</i>' : '<i class="er" title="perdeu">✕</i>') : "<i></i>").join("");
  const linha = (l, s) => `<div class="dl"><span>${swJogo(P.h, P.a, s)}${esc(nomeC(s))}</span><b>${n[l]}</b><span class="bl">${bolas(l)}</span></div>`;
  return `<div class="disp" aria-label="Disputa de pênaltis">${linha("h", P.h)}${linha("a", P.a)}</div>`;
}
// um disparo do relógio: o motor anda um minuto (ou uma cobrança da disputa) e a tela reage ao que aconteceu
export function tick() {
  if (!G || vv.toque) return;
  vv.semReplay = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  vv.trocas = vv.deixas = vv.casos = vv.saidas = S.aba === "jogo";  // as substituições, os cartões, as lesões, a saída de bola e a deixa de um lance só param o jogo de quem está vendo o campinho
  const P = minhaPartida(G), era = eraDe(P), r = passo(G, vv, performance.now());
  if (P) somDoJogo(doPasso(G, vv, P, era, r)); if (S.aba !== "jogo") cala();
  if (r.gol || r.lance) golNoPainel();
  if (r.troca) paradaNoPainel();
  if (r.o === "nada") { if (r.troca || r.lance) atualizarVivo(); return; }
  if (r.o === "fim") { fimNaTela(); return; }
  if (r.o === "cobranca") { atualizarVivo(); if (r.salvar) salvar(); return; }
  if (r.salvar) salvar();
  if (r.o === "disputa") { atualizarVivo(); topo(G.clube); return; }
  if (S.aba === "jogo") { if ($("vivoBox") && !vv.pausa) atualizarVivo(); else render(); }
  if (!$("topo").hidden) topo(G.clube);  // vendo o jogo, o topo fica escondido
}
// jogos sem o seu time (fase da Copa ou playoff da Série B): a lista de placares ao vivo, com o relógio e a barra de controles
export function pAssistir() {
  if (vv.pausa) iniciarRelogio();  // sem pausa: ao abrir (ou reabrir o app), o jogo segue sozinho
  let h = G.aviso ? `<div class="aviso">${esc(G.aviso)}</div>` : "";
  h += `<section class="bloco vivo sec" id="vivoBox"><div class="relogio" role="progressbar" aria-label="Minuto do jogo" aria-valuemin="0" aria-valuemax="90"><span id="vivoRel"></span></div><div id="vivoJogos"></div></section>`;
  h += `<div class="barra vivobar" id="vivoTools"></div>`;
  $("painel").innerHTML = h;
  atualizarVivo();
}
export function assistirHTML() {
  const V = G.partida, m = V.min;
  const estado = m === 0 ? "vai começar" : m >= 90 ? "fim" : `<b>${m}'</b> · ao vivo`;
  // Copa sem o seu time: a lista dos jogos da fase (empate vai para os pênaltis no fim)
  if (V.tipo === "copa") return `<h3 class="asst">${esc(V.rot)} · ${estado}</h3>${listaRes(V.A, m)}${m >= 90 ? "" : `<p class="muted asst-n">${V.A[0]?.p0 ? "Jogo de ida: ninguém é eliminado hoje, a vaga se decide na volta." : V.A[0]?.pi ? "Embaixo de cada placar, o agregado. Empate no agregado vai para os pênaltis." : "Empate no fim vai para os pênaltis."}</p>`}`;
  const perna = G.po.perna === 0 ? "ida" : "volta";
  const agr = perna === "volta" ? V.B.map(P => {
    const k = G.po.conf.findIndex(c => c.includes(P.h)), [hi, lo] = G.po.conf[k];
    const aH = G.po.ag[k][0] + (P.h === hi ? P.gh : P.ga), aL = G.po.ag[k][1] + (P.h === hi ? P.ga : P.gh);
    return `<p class="muted asst-n">No agregado: ${esc(nomeC(hi))} ${aH} × ${aL} ${esc(nomeC(lo))}${aH === aL ? ` · empate classifica o ${esc(nomeC(hi))}, mais bem colocado` : ""}</p>`;
  }).join("") : "";
  return `<h3 class="asst">Playoff da Série B · ${perna} · ${estado}</h3>${listaRes(V.B, m)}${agr}`;
}
export function pAoVivo() {
  if (!minhaPartida(G)) return pAssistir();
  abrirAoVivo(G, vv);  // reaberto com uma lesão esperando troca
  const P = minhaPartida(G), d = G.partida.B.includes(P) ? "B" : "A";
  if (REPLAY_GOL) preparaPartida(G, P);  // a biblioteca dos replays em 3D e as formas dos jogadores chegam antes do primeiro gol
  let h = G.aviso ? `<div class="aviso">${esc(G.aviso)}</div>` : "";
  // tela grande (09-telas-grandes.css): uma escalação de cada lado e o jogo no meio; no celular as laterais somem e fica
  // o bloco Escalações de sempre
  // o narrador fica acima de tudo, numa faixa própria (em tela grande, acima das escalações e do jogo)
  h += `<div class="narra" id="narra" aria-live="polite" hidden></div>`;
  h += `<div class="vgrade"><aside class="vlado" id="vivoEscH"></aside><div class="vmeio">`;
  h += `<section class="bloco vivo sec" id="vivoBox"><div class="placar"><div id="vivoPl"></div>${campinhoHTML()}${estVivoHTML(P)}<div id="vivoPen"></div><div class="relogio" role="progressbar" aria-label="Minuto do jogo" aria-valuemin="0" aria-valuemax="90"><span id="vivoRel"></span></div><div id="vivoEv"></div><div id="vivoSt"></div></div><button type="button" class="rep" id="vivoRep" hidden></button><div id="vivoTroca"></div></section>`;
  h += `<section class="bloco sec vesc"><h2>Escalações</h2><div id="vivoEsc"></div></section></div><aside class="vlado" id="vivoEscA"></aside></div><div class="voutros lin">`;
  for (const x of d === "A" ? ["A", "B"] : ["B", "A"]) if (G.partida[x].length > (x === d ? 1 : 0)) h += `<section class="bloco sec"><h2 id="vivoT${x}"></h2><div id="vivo${x}"></div></section>`;
  // controles numa barra fixa no pé da tela: ficam sempre no mesmo lugar, mesmo com a lista de lances crescendo
  h += `</div><div class="barra vivobar" id="vivoTools"></div>`;
  $("painel").innerHTML = h;
  atualizarVivo(true);
}
// o alto-falante do botão do som: mudo e ligado
const ALTO_FALANTE = ['<path d="M15.5 9.5l5 5m0-5l-5 5"/>', '<path d="M15 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>'].map(p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" d="M4 9.5h3.2L11.5 6v12l-4.3-3.5H4z"/>${p}</svg>`);
// escreve o HTML num bloco só se ele mudou, e só no pedaço que mudou (um placar, uma barra de fôlego): refazer a tela inteira a cada
// minuto fazia o campinho engasgar
const escrito = new WeakMap(), molde = document.createElement("template");
function remenda(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  if (x.length !== y.length || x.some((n, i) => n.nodeName !== y[i].nodeName)) { a.replaceChildren(...y); return; }
  x.forEach((n, i) => {
    const m = y[i]; if (n.isEqualNode(m)) return; if (n.nodeType !== 1) { n.nodeValue = m.nodeValue; return; }
    for (const {name} of [...n.attributes]) if (!m.hasAttribute(name)) n.removeAttribute(name);
    for (const {name, value} of m.attributes) if (n.getAttribute(name) !== value) n.setAttribute(name, value);
    remenda(n, m);
  });
}
const poe = (el, html) => { if (!el || escrito.get(el) === html) return; if (escrito.has(el)) { molde.innerHTML = html; remenda(el, molde.content); } else el.innerHTML = html; escrito.set(el, html); };
// os blocos de baixo do placar (as estatísticas, as escalações e os outros jogos) são refeitos um por quadro da tela, para nenhum quadro
// esperar por todos; o pedido novo de um bloco toma o lugar do que ainda não foi atendido
const fila = new Map();
let naFila = 0;
function umBloco() { naFila = 0; const [k, faz] = fila.entries().next().value ?? []; if (!faz) return; fila.delete(k); if ($("vivoBox")) faz(); if (fila.size) naFila = requestAnimationFrame(umBloco); }
// as escalações ficam dos dois lados do jogo na tela larga (09-telas-grandes.css) e num bloco só nas outras
const larga = globalThis.matchMedia?.("(min-width:1100px)");
larga?.addEventListener("change", () => { if (G?.partida && S.aba === "jogo") atualizarVivo(); });
/** redesenha o jogo ao vivo; ja: tudo de uma vez (a tela acabou de ser montada), sem deixar os blocos de baixo para os quadros
 *  seguintes */
export function atualizarVivo(ja = false) {
  if (!$("vivoBox")) return;
  if (!minhaPartida(G)) {  // assistindo ao playoff da Série B
    const m = G.partida.min, bar = $("vivoTools"), chave = "assistir";
    $("vivoRel").style.width = m / 90 * 100 + "%"; $("vivoRel").parentElement.setAttribute("aria-valuenow", m);
    poe($("vivoJogos"), assistirHTML());
    if (bar.dataset.k !== chave) {
      bar.dataset.k = chave;
      bar.innerHTML = `<button type="button" class="pri larga" id="vivoPular">${G.partida.tipo === "copa" ? "Pular para o fim da fase" : "Pular para o fim do playoff"}</button>`;
    }
    return;
  }
  // T: o jogo como a tela o conta. Durante a cena de um lance, é como estava antes dele, até a jogada se resolver
  const agora = performance.now(), V = G.partida, P = minhaPartida(G), T = partidaNaTela(G, vv, agora), m = V.min, d = V.B.includes(P) ? "B" : "A", l = ladoDe(P, G.clube), L = P.L[l];
  const disp = P.penK != null && P.pen;  // na disputa, o placar das cobranças fica nas bolinhas, logo abaixo
  if ($("estAdv")) $("estAdv").textContent = EST[estDe(T.L[l === "h" ? "a" : "h"])].n;  // (o adversário pode mudar de estratégia por causa do lance)
  const kpo = V.tipo === "playoff" && G.po ? G.po.conf.findIndex(c => c.includes(P.h)) : -1, hiPo = kpo >= 0 ? G.po.conf[kpo][0] : null;
  const agPo = kpo >= 0 && G.po.perna === 1 ? ` · agregado ${G.po.ag[kpo][0] + (P.h === hiPo ? T.gh : T.ga)} × ${G.po.ag[kpo][1] + (P.h === hiPo ? T.ga : T.gh)}` : "";
  poe($("vivoPl"), painelVivo(T, `${V.rot}${V.tipo === "copa" ? (P.pi ? ` · agregado ${P.pi[0] + T.gh} × ${P.pi[1] + T.ga}` : "") : V.tipo === "playoff" ? agPo : ` · Série ${d}`}${P.cl ? ` · ${P.cl}` : ""}`, disp, m));
  poe($("vivoPen"), disp ? disputaHTML(P) : "");
  replayNaTela(P);
  const vem = parada(vv, agora), troca = trocaNaTela(vv, agora), leva = deixa(vv, agora), caso = casoNaTela(vv, agora);
  campinhoNaTela(P, T, m, {esconder: disp, replay: $("vivoBox").classList.contains("emrep"), parada: troca, segura: !!vem && !troca, deixa: leva, caso: caso && {...vv.gol, agora}, houve: casoHouve, saiu: casoSaiu, cobrou: casoCobrou, rola: !!vem || !!leva || !!caso || lanceNoCampinho(vv, agora) || (!vv.pausa && !festa(vv, agora))});
  narrarVivo(cartaoNarrador(G, vv, agora), P);
  const adv = l === "h" ? "a" : "h";
  { // ataque total e retranca: o fôlego de quem duela (seus atacantes × defensores deles, ou seus defensores × atacantes deles)
    const k = estDe(P.L[l]), at = k === "ataque", fa = folegoSetor(G, P.L[l], at ? "A" : "D"), fb = folegoSetor(G, P.L[adv], at ? "D" : "A");
    $("estFol").textContent = (at || k === "retranca") && fa != null && fb != null ? `Fôlego: ${at ? "seu ataque" : "sua defesa"} ${Math.round(fa)}% × ${at ? "defesa" : "ataque"} deles ${Math.round(fb)}%` : "";
  }
  $("vivoRel").style.width = m / 90 * 100 + "%"; $("vivoRel").parentElement.setAttribute("aria-valuenow", m);
  poe($("vivoEv"), T.ev.length ? eventos(T) : '<p class="muted" style="padding:10px 14px;margin:0">Nada ainda.</p>');
  ajustaFundo();
  // os botões só são refeitos quando a situação muda (pausa, intervalo, trocas feitas): recriar o botão a cada minuto fazia o toque
  // em "Pausar" se perder no celular
  const vel = `<button type="button" id="vivoVel" aria-label="Velocidade do jogo: ${G.vel || 1} vezes">${G.vel || 1}x</button>` + (temSom ? `<button type="button" id="vivoSom" aria-label="Som do jogo" aria-pressed="${somLigado()}">${ALTO_FALANTE[+somLigado()]}</button>` : "");
  const trocas = `<button type="button" id="vivoTrocas">Trocas ${L.sub}/${SUB.max}</button>`, pular = `<button type="button" id="vivoPular">Pular ao fim</button>${vel}`;
  const chave = `${vv.pausa}|${m === 0}|${L.sub}|${G.vel || 1}|${somLigado()}|${!!disp}`, bar = $("vivoTools");
  if (bar.dataset.k !== chave) {
    bar.dataset.k = chave;
    bar.innerHTML = disp ? (vv.pausa ? `<button type="button" class="pri" id="vivoSeguir">Continuar</button>${vel}` : `<button type="button" class="pri" id="vivoDisp">Pular disputa</button>${vel}`)
      : vv.pausa === "lesao" ? `<p class="dica">Escolha quem entra no painel de trocas.</p>${pular}` : vv.pausa === "intervalo"
      ? `<button type="button" class="pri" id="vivoSeguir">Começar 2º tempo</button>${trocas}${pular}`
      : vv.pausa ? `<button type="button" class="pri" id="vivoSeguir">${m === 0 ? "Começar" : "Continuar"}</button>${trocas}${pular}`
      : `<button type="button" class="pri" id="vivoPausa">Pausar</button>${trocas}${pular}`;
  }
  poe($("vivoTroca"), vv.painel ? trocaHTML() : "");
  const dosLados = !!larga?.matches; fila.clear();
  fila.set("st", () => poe($("vivoSt"), m > 0 && T.st ? estatHTML(T, true) : ""));
  if (dosLados) for (const [k, x] of [["vivoEscH", "h"], ["vivoEscA", "a"]]) fila.set(k, () => poe($(k), escalacoesHTML(T, x))); else fila.set("vivoEsc", () => poe($("vivoEsc"), escalacoesHTML(T)));
  for (const x of ["A", "B"]) if ($("vivo" + x)) fila.set(x, () => { $("vivoT" + x).textContent = V.tipo === "copa" ? `Outros jogos da Copa · ${m}'` : `${x === d ? "Outros jogos" : "Jogos"} da Série ${x} · ${m}'`; poe($("vivo" + x), listaRes(V[x].filter(y => y !== P), m)); });
  if (ja) { for (const faz of fila.values()) faz(); fila.clear(); } else naFila ||= requestAnimationFrame(umBloco);
}
// painel de substituição do técnico: entra jogador de qualquer posição, desde que o time mantenha o mínimo em campo
// (1 goleiro, 3 defensores e 2 meio-campistas); goleiro só troca com goleiro, a não ser na troca obrigatória do goleiro expulso.
// O que entra no painel (e quem fica selecionado) vem do motor (painelTrocas); aqui, o desenho
export function trocaHTML() {
  const T = painelTrocas(G, vv), {P, l, pode, lesionados, contagem: c0, forca: agora} = T, L = P.L[l], m = G.partida.min;
  const forcado = lesionados.length > 0, semGol = T.golPend != null, expulso = T.expulso;
  const POS = {G: "goleiro", D: "defensor", M: "meio-campista", A: "atacante"}, form = c => `${c.D}-${c.M}-${c.A}`;
  const sinal = x => { const r = Math.round(x * 10) / 10, t = Math.abs(r).toFixed(1).replace(".", ","); return r > 0 ? `<b class="up">+${t}</b>` : r < 0 ? `<b class="dn">−${t}</b>` : "<b>=</b>"; };
  // como o time fica se este jogador entrar no lugar do selecionado
  // fôlego: o número fica em destaque, amarelo abaixo de 70% e vermelho abaixo de 50% (as mesmas faixas das barras da escalação)
  const fv = v => { const n = Math.round(v); return `fôlego <b class="fv${n < 50 ? " bx" : n < 70 ? " md" : ""}">${n}%</b>`; };
  const efeito = (sai, ent) => {
    const e = efeitoTroca(G, L, sai, ent), p = G.P[ent];
    const fo = p.s === "G" ? "" : `<span class="fo-b">${fv(L.en?.[ent] ?? 100)}${p.dg ? " · jogou há pouco" : ""}</span>`;
    return `<em class="prev">${fo}${form(e.contagem)} · ataque ${sinal(e.forca.att - agora.att)} · defesa ${sinal(e.forca.def - agora.def)}</em>`;
  };
  // mesmas linhas das escalações: posição, nome e força (toque para escolher)
  const linha = (p, attr, on, marcas = "", extra = "") => `<button type="button" ${attr}="${p.id}" aria-pressed="${on}">${psHTML(p, L.on.includes(p.id) && p.id === L.gol)}<span class="nm">${esc(p.n)}${p.hab.length ? ` <small>${p.hab.join("/")}</small>` : ""}${extra}</span><span class="mk">${marcas}<b>${p.f}</b></span></button>`;
  let h = `<div class="troca"><h3>${semGol ? (expulso ? "Goleiro expulso" : "Sem goleiro em campo") : forcado ? "Lesão: troca obrigatória" : intervalo(m) ? "Trocas no intervalo" : `Trocas no minuto ${m}`}</h3>`;
  h += `<p class="cont">Trocas: ${L.sub} de ${SUB.max} · paradas: ${L.par} de ${SUB.paradas}${intervalo(m) ? " · o intervalo não conta" : L.aberta ? " · esta parada já contou" : " · trocar agora gasta 1 parada"}.</p>`;
  h += `<p class="cont">Em campo: <b>${form(c0)}</b> · ataque <b>${Math.round(agora.att)}</b> · defesa <b>${Math.round(agora.def)}</b>. Mínimo: 1 goleiro, 3 defensores e 2 meio-campistas.</p>`;
  if (semGol) {
    // goleiro expulso (ou machucado sem reposição): troca obrigatória ou, sem troca, alguém vai para o gol
    const gk = G.P[T.golPend], oque = expulso ? "foi expulso" : "saiu machucado";
    const marca = id => (P.pend.includes(id) ? "✚ " : "") + (P.am.includes(id) ? '<i class="cartao am"></i> ' : "");
    if (T.tipo === "goleiro") {
      h += `<p style="margin:0 0 8px"><b>${esc(gk.n)}</b> ${oque}. Troca obrigatória: escolha o jogador de linha que sai e o goleiro que entra.</p>`;
      h += `<div class="gr"><h3>Sai</h3><div class="linhas">${T.sai.map(id => linha(G.P[id], "data-saig", id === vv.sel, marca(id) + (id === vv.sel ? "✓ " : ""))).join("")}</div></div>`;
      return h + `<div class="gr"><h3>Goleiro que entra no lugar de ${esc(G.P[vv.sel].n)}</h3><div class="linhas">${T.entram.map(p => linha(p, "data-entrag", false, "↑ ")).join("")}</div></div></div>`;
    }
    const motivo = {trocas: "você não tem mais trocas", paradas: "as 3 paradas já foram usadas", goleiro: "não há goleiro disponível no banco", linha: "não há jogador de linha para sair"}[T.motivo];
    if (T.tipo === "semGoleiro") return h + `<p style="margin:0 0 8px"><b>${esc(gk.n)}</b> ${oque} e não há jogador de linha que possa ir para o gol: o time segue sem goleiro.</p><div class="tools"><button type="button" class="pri" id="vivoSemGol">Seguir sem goleiro</button></div></div>`;
    h += `<p style="margin:0 0 8px"><b>${esc(gk.n)}</b> ${oque} e ${motivo}. Escolha o jogador de linha que vai para o gol até o fim da partida.</p>`;
    return h + `<div class="gr"><h3>Vai para o gol</h3><div class="linhas">${T.gol.map(id => linha(G.P[id], "data-gol", false, (id === T.sugerido ? "sugerido · " : "") + marca(id) + "🧤 ")).join("")}</div></div></div>`;
  }
  if (forcado) {
    const p = G.P[lesionados[0]], ps = papel(G, L, p.id);
    const fica = (T.motivo === "goleiro" ? " Não há goleiro no banco" : T.motivo === "banco" ? " Ninguém no banco pode entrar no lugar dele" : " Você não tem mais trocas") + ": o time segue com um a menos" + (ps === "G" ? " e um jogador de linha vai para o gol." : ".");
    h += `<p style="margin:0 0 8px"><b>${esc(p.n)}</b> se machucou e não pode continuar.${T.tipo === "semTroca" ? fica : " Escolha quem entra."}</p>`;
    if (T.tipo === "semTroca") return h + `<div class="tools"><button type="button" class="pri" id="vivoSem">Seguir com um a menos</button></div></div>`;
  } else if (T.tipo === "acabou") return h + `<p style="margin:0">Você não tem mais trocas nesta partida.</p><div class="tools"><button type="button" id="vivoFechar">Fechar</button></div></div>`;
  // quem sai (o improvisado no gol fica até o fim: só sai se se machucar) e quem pode entrar no lugar do selecionado
  const sel = G.P[vv.sel], ps = papel(G, L, vv.sel), entram = T.entram;
  const preso = ps !== "G" && c0[ps] <= MINIMO[ps];  // a posição dele está no mínimo: só entra alguém da mesma posição
  const regra = ps === "G" ? "Goleiro só troca com goleiro." : preso ? `Com ${qtd(c0[ps], ps)} em campo (${c0[ps] < MINIMO[ps] ? `o mínimo é ${MINIMO[ps]}` : "o mínimo"}), só entra ${POS[ps]} no lugar dele.` : "";
  const folego = id => G.P[id].s === "G" || papel(G, L, id) === "G" ? "" : `<em class="prev">${fv(L.en?.[id] ?? 100)}</em>`;
  h += `<div class="gr"><h3>Sai</h3><div class="linhas">${T.sai.map(id => linha(G.P[id], "data-sai", id === vv.sel, (P.am.includes(id) ? '<i class="cartao am"></i> ' : "") + (id === vv.sel ? "✓ " : ""), folego(id))).join("")}</div></div>`;
  // quem pode entrar, por posição (a mesma primeiro); com o efeito de cada um na formação, no ataque e na defesa
  const grupos = ["G", "D", "M", "A"].sort((x, y) => (x !== ps) - (y !== ps)).map(st => [st, entram.filter(p => p.s === st)]).filter(g => g[1].length);
  const lista = ps2 => ps2.map(p => linha(p, "data-entra", false, "↑ ", efeito(vv.sel, p.id))).join("");
  const cansado = ps !== "G" && (L.en?.[vv.sel] ?? 100) < 100;
  h += `<div class="gr"><h3>Entra no lugar de ${esc(sel.n)}</h3>${regra ? `<p class="cont">${regra}</p>` : ""}<p class="cont">Fôlego de quem está no banco e o efeito se entrar agora${intervalo(m) ? ", no intervalo" : `, aos ${m}'`}.${cansado ? ` ${esc(sel.n.split(" ")[0])} está com ${Math.round(L.en[vv.sel])}% de fôlego: quanto mais ele cansar, maior o ganho.` : ""}</p>${grupos.length ? grupos.map(([st, ps2]) => `<p class="gpos">${NOMES_POS[st][1][0].toUpperCase() + NOMES_POS[st][1].slice(1)}</p><div class="linhas">${lista(ps2.slice(0, 5))}</div>${ps2.length > 5 ? `<details><summary>Ver mais ${ps2.length - 5}</summary><div class="linhas">${lista(ps2.slice(5))}</div></details>` : ""}`).join("") : `<p class="muted" style="margin:0">Não há quem possa entrar no lugar dele.</p>`}</div>`;
  if (!forcado) h += `<div class="tools"><button type="button" id="vivoFechar">Fechar</button></div>`;
  return h + `</div>`;
}
// estatísticas da temporada, numa linha própria sob as informações do jogador
export function statsHTML(p) {
  const j = jogosTemp(p), g = (p.g || 0) + (p.kg || 0), as = (p.as || 0) + (p.ka || 0), ca = (p.ca || 0) + (p.kam || 0), cv = (p.cv || 0) + (p.kvm || 0), md = mediaNota(p);
  const c = (v, rot, tit, cls = "") => `<span class="c${cls}" title="${tit}"><b>${v}</b><small>${rot}</small></span>`;
  const cart = ca || cv ? `${ca ? `${ca}<i class="cartao am"></i>` : ""}${cv ? `${ca ? " " : ""}${cv}<i class="cartao vm"></i>` : ""}` : "0";
  return `<span class="sts">${c(j, "jogos", "jogos na temporada")}${c(md != null ? virg(md.toFixed(1)) : "–", "média", "média de notas no campeonato", md != null ? ` m-${faixaNota(md)}` : "")}` +
    `${c(g, "gols", "gols na temporada")}${c(as, "assist.", "assistências na temporada")}${c(cart, "cartões", `${ca} amarelo${ca === 1 ? "" : "s"} e ${cv} vermelho${cv === 1 ? "" : "s"} na temporada`)}</span>`;
}
