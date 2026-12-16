// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {JOGO} from "../marca.js";
import {NOMES} from "@dados";
import {G, S} from "../estado.js";
import {CLUBES} from "@jogo/motor/data/base";
import {MOT, escalarAuto, indices, mandoDe, probs} from "@jogo/motor/engine/nucleo";
import {EST, GASTO_POS, estDe, estInicialIA, mediasGols, multEst} from "@jogo/motor/engine/estrategia";
import {escUsuario} from "@jogo/motor/engine/rodada";
import {classificacao} from "@jogo/motor/engine/tabela";
import {divDe, envolvidoPlayoff} from "@jogo/motor/engine/temporada";
import {numerarClube} from "@jogo/motor/engine/mercado";
import {reais} from "@jogo/motor/engine/propostas";
import {fGasto} from "@jogo/motor/engine/financas";
import {equilibrarClassico} from "@jogo/motor/engine/lances";
import {copaPendente, naCopa, pernaCopa} from "@jogo/motor/engine/copa";
import {$, BOLA, camisa, compProx, pct100} from "./base.js";
import {esc, nomeC, txt} from "@jogo/motor/texto";
import {pJogo} from "./resumos.js";
import {pAoVivo, vv} from "./vivo.js";
import {desenharFicha, fv, pMerc} from "./ficha.js";
import {nomeCurto, pEsc, pTab} from "./painel.js";
import {pCal} from "./calendario.js";
import {inicio, pCar, pDem, telaRegras, topoPrevia} from "./diretoria.js";

// ---------- desenho ----------
// dois modos: na partida (do toque em Jogar até "Siga para a próxima rodada") só a aba Jogo
// aparece; na preparação aparecem Escalação, Mercado, Tabela e Carreira
export const naPartida = () => !!G.partida || G.modo === "jogo";
export function abasVisiveis() {
  if (naPartida()) return ["jogo"];
  return ["esc", "cal", "merc", "tab", "car"];
}
export const abaPadrao = () => naPartida() ? "jogo" : G.fase === "mercado" ? "merc" : G.fase === "fim" ? "tab" : "esc";
export function render() {
  if (G && G.clube && CLUBES[G.clube]) numerarClube(G, G.clube, false);  // quem chegou ou subiu da base ganha número
  const on = !!G && !S.trocando;
  if (fv.id != null && (!on || S.aba !== "merc" || G.partida)) { fv.id = null; desenharFicha(); }
  $("topo").hidden = on && naPartida();  // na partida e no fim da rodada, o placar já diz tudo (no fim, os eventos do jogo ficam no topo)
  $("tabs").hidden = !on || naPartida();  // na partida, nem a barra de abas aparece
  $("acoes").hidden = !on || !!G.partida;  // a partida ao vivo tem a própria barra (Pausar, Trocas, Pular ao fim)
  if (!on) { topo(null); if (S.regrasDe) { topoPrevia(S.regrasDe); telaRegras(); } else inicio(); return; }
  if (G.dem && !G.partida && G.modo !== "jogo") { topo(G.clube); $("tabs").hidden = true; $("acoes").hidden = true; pDem(); return; }
  const vis = abasVisiveis();
  if (!vis.includes(S.aba)) S.aba = abaPadrao();
  topo(G.clube);
  for (const b of $("tabs").children) { b.hidden = !vis.includes(b.dataset.t); b.setAttribute("aria-selected", b.dataset.t === S.aba); }
  $("tabs").style.gridTemplateColumns = `repeat(${vis.length},minmax(0,1fr))`;
  // ponto na aba Mercado quando há propostas pelos seus jogadores
  $("tabs").querySelector('[data-t="merc"]').classList.toggle("tem", (!!G.lembra && S.aba !== "merc") || !!G.ofertas?.some(o => o.st !== "pedi") || !!G.neg?.some(x => x.st === "contra" || x.st === "acordo" || (x.tk === G.tick && (x.st === "ok" || x.st === "rec"))) || !!(G.resp && G.resp.tk === G.tick && G.resp.xs.length) || (!!G.pat && !G.pat.ok));
  const entrou = S.aba !== S.ultAba; S.ultAba = S.aba;
  if (entrou && S.aba === "tab") S.divTab = compProx();
  ({jogo: G.partida ? pAoVivo : pJogo, cal: pCal, merc: pMerc, esc: pEsc, tab: pTab, car: pCar})[S.aba]();
  // avisos (começo de temporada, pré-temporada, novidades...) aparecem no topo de qualquer aba da preparação
  if (G.aviso && S.aba !== "jogo") $("painel").insertAdjacentHTML("afterbegin", `<div class="aviso">${esc(G.aviso)}</div>`);
  if (entrou && S.aba === "cal") rolarProx();
}
// leva o próximo jogo para o meio da tela (o topo e a barra de baixo não cobrem)
export function rolarProx() {
  const li = document.querySelector(".cal li.prox"); if (!li) return;
  const r = li.getBoundingClientRect(), barra = $("acoes").hidden ? 0 : $("acoes").offsetHeight;
  scrollTo(0, Math.max(0, scrollY + r.top - (innerHeight - barra) / 2 + r.height / 2));
}
// linhas do cabeçalho: uma informação por linha
export const linhasTopo = a => { $("tSub").innerHTML = a.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join(""); };
export function topo(s) {
  const h = $("topo");
  $("tCamisa").innerHTML = s ? camisa(s, "camisa") : BOLA;
  if (!s) { h.style.cssText = ""; $("tNome").textContent = JOGO.nome; linhasTopo([JOGO.chamada, "Escolha um clube das Séries A ou B de 2026 para começar."]); return; }
  const c = CLUBES[s]; h.style.setProperty("--c1", c.c1); h.style.setProperty("--c2", c.c2); h.style.setProperty("--tx", txt(c.c1));
  $("tNome").textContent = c.n;
  const preTemp = G.fase === "mercado" && !G.partida;
  // fase da Copa sem o seu time: dá para assistir antes de jogar a rodada (se não, ela é simulada com a rodada)
  const verCopa = !G.partida && G.modo !== "jogo" && G.fase === "liga" && copaPendente(G) && !naCopa(G);
  $("pickTudo").hidden = !preTemp && !verCopa;
  $("pickTudo").textContent = verCopa ? "Ver a Copa" : "Começar já";
  $("jogar").disabled = false; $("salvarRap").hidden = !!G.partida;
  const d = divDe(G, s);
  if (G.partida) { const m = G.partida.min; linhasTopo([`Temporada ${G.temp}`, G.partida.rot, m === 0 ? "Vai começar" : m === 45 && vv.pausa === "intervalo" ? "Intervalo" : m + "'"]); $("jogar").textContent = "Pular para o fim"; return; }
  const caixa = `caixa de ${reais(G.cx?.[s] ?? 0)}`;
  if (preTemp) { linhasTopo([`Pré-temporada ${G.temp + 1}`, `Série ${d} · ${caixa}`, `Janela de transferências: dia ${G.merc.dia} de ${G.merc.dias}`]); $("jogar").textContent = G.merc.dia < G.merc.dias ? `Próximo dia (${G.merc.dia + 1}/${G.merc.dias})` : `Começar a temporada ${G.temp + 1}`; return; }
  const t = classificacao(G, d), pos = t.findIndex(x => x.s === s) + 1, tb = G.tab[s], acabou = G.modo === "jogo" && G.ult && G.fase !== "fim";
  // o playoff de acesso é só da Série B (3º × 6º e 4º × 5º): quem não está nele vê que as 38 rodadas acabaram
  const env = G.fase === "playoff" && envolvidoPlayoff(G);
  const fase = acabou ? `${G.ult.rot} encerrada` : G.fase === "liga" ? (copaPendente(G) && naCopa(G) ? `${NOMES.copa} · ${pernaCopa(G.copa)}` : `Rodada ${Math.min(G.rod + 1, 38)} de 38`)
    : G.fase === "playoff" ? (env ? `Playoff de acesso · jogo de ${G.po.perna === 0 ? "ida" : "volta"}` : "38 rodadas encerradas")
    : G.fase === "final" ? (naCopa(G) ? `Final da ${NOMES.copa}` : `Falta a final da ${NOMES.copa}`) : "Temporada encerrada";
  linhasTopo([`Temporada ${G.temp}`, `Série ${d} · ${caixa}`, fase, G.fase === "playoff" && !env && !acabou ? "Falta o playoff da Série B" : "",
    tb.j ? `${pos}º lugar com ${tb.p} ponto${tb.p === 1 ? "" : "s"}` : ""]);
  const b = $("jogar");
  if (G.modo === "jogo") { b.textContent = G.fase === "fim" ? "Siga para a próxima temporada" : G.fase === "final" ? "Siga para a final da Copa" : G.fase === "playoff" && !envolvidoPlayoff(G) && G.po.perna === 1 ? "Ver o jogo de volta" : "Siga para a próxima rodada"; return; }
  b.textContent = G.fase === "liga" ? (copaPendente(G) && naCopa(G) ? "Jogar a Copa" : `Jogar rodada ${G.rod + 1}`) : G.fase === "playoff" ? (G.po.conf.some(x => x.includes(G.clube)) ? `Jogar playoff (${G.po.perna === 0 ? "ida" : "volta"})` : `Ver o playoff da Série B (${G.po.perna === 0 ? "ida" : "volta"})`)
    : G.fase === "final" ? (naCopa(G) ? "Jogar a final da Copa" : "Ver a final da Copa") : `Ir para a pré-temporada ${G.temp + 1}`;
}
export function placar(h, a, rot, gh, ga, estado, est) {
  // est: [estratégia do mandante, do visitante], mostradas embaixo de mandante/visitante (no jogo e na prévia)
  const dados = (s, lado) => `<div class="t ${lado}" style="background:${CLUBES[s].c1};color:${txt(CLUBES[s].c1)};--c2:${CLUBES[s].c2}">${esc(nomeC(s))}<small>${lado === "h" ? "mandante" : "visitante"}</small>${est ? `<small class="est">${esc(EST[est[lado === "h" ? 0 : 1]].n)}</small>` : ""}</div>`;
  return `<div class="lbl"><span>${esc(rot)}</span><span>${estado ?? (gh == null ? "próximo jogo" : "final")}</span></div><div class="pl">${dados(h, "h")}<div class="s">${gh == null ? '<i>×</i>' : `${gh}<i>×</i>${ga}`}</div>${dados(a, "a")}</div>`;
}
export function previa(px) {
  // chances com a sua estratégia e com a que o adversário deve usar
  const ids = s => s === G.clube ? escUsuario(G).ids : escalarAuto(G, s, "4-4-2"), Lh = {on: ids(px.h)}, La = {on: ids(px.a)};
  Lh.est = px.h === G.clube ? (EST[G.est] ? G.est : "equilibrado") : estInicialIA(G, Lh, La, true);
  La.est = px.a === G.clube ? (EST[G.est] ? G.est : "equilibrado") : estInicialIA(G, La, Lh, false);
  // as chances contam o fôlego médio que cada estratégia deixa ao longo do jogo (o ataque total cansa mais, a posse menos),
  // e com ele o duelo de fôlego do ataque total e da retranca
  for (const L of [Lh, La]) { L.en = {}; for (const id of L.on) if (G.P[id].s !== "G") L.en[id] = 100 - (MOT.gasto * EST[estDe(L)].gasto * GASTO_POS[G.P[id].s] * fGasto(G, L === Lh ? px.h : px.a) * 45.5 - MOT.intervalo / 2); }
  let mg = mediasGols(indices(G, Lh.on, null, Lh.en), indices(G, La.on, null, La.en), multEst(G, Lh, La), !!px.neutro, mandoDe(px.h));
  if (px.cl) mg = equilibrarClassico(...mg);
  const [v, e, d] = probs(...mg);
  const eu = px.h === G.clube ? [v, e, d] : [d, e, v], q = pct100(eu);
  return `<div class="placar">${placar(px.h, px.a, px.rot + (px.cl ? ` · ${px.cl}` : ""), undefined, undefined, undefined, [Lh.est, La.est])}<div class="prob"><div class="bar" role="img" aria-label="Chances do ${esc(nomeC(G.clube))}: vitória ${q[0]}%, empate ${q[1]}%, derrota ${q[2]}%"><span style="width:${q[0]}%;background:var(--win)"></span><span style="width:${q[1]}%;background:var(--draw)"></span><span style="width:${q[2]}%;background:var(--loss)"></span></div>
    <div class="lg"><span>Vitória ${q[0]}%</span><span>Empate ${q[1]}%</span><span>Derrota ${q[2]}%</span></div></div></div>`;
}
// posição na escalação: o jogador de linha improvisado no gol aparece como G, com a posição de origem embaixo
export const psHTML = (p, noGol) => noGol ? `<span class="ps imp s-G" title="${esc(p.pos)} improvisado no gol"><b>G</b><small>${esc(p.pos)}</small></span>` : `<span class="ps s-${p.s}">${esc(p.pos)}</span>`;
// lances em duas colunas (mandante | visitante), com as marcas das escalações
export function eventos(j) {
  if (!j.ev.length) return '<p class="muted" style="padding:10px 14px;margin:0">Sem gols nem cartões.</p>';
  const n = {h: 11, a: 11};
  const semTroca = l => new Set((j.L?.[l]?.fora || []).filter(x => x[1] === "les").map(x => x[0]));
  const st = {h: semTroca("h"), a: semTroca("a")};
  const marca = {gol: "⚽", am: '<i class="cartao am" title="amarelo"></i>', vm: '<i class="cartao vm" title="vermelho"></i>', les: "✚", sub: "⇄", gk: "🧤", pp: "❌"};
  const col = {h: [], a: []};
  for (const [m, t, id, l, seg, tg] of j.ev) {
    const p = G.P[id];
    const nc = x => esc(x.n.length > 11 ? nomeCurto(x.n) : x.n);
    let nome = nc(p), nota = "";
    if (t === "vm") { n[l]--; nota = `${seg ? "2º amarelo · " : ""}time com ${n[l]}`; }
    if (t === "les") { const sf = seg ? `fora por ${seg} semana${seg > 1 ? "s" : ""}` : ""; if (st[l].has(id)) { n[l]--; nota = `${sf ? sf + " · " : ""}sem troca · time com ${n[l]}`; } else nota = sf; }
    if (t === "sub") { nome = `<i class="ent" title="entrou">↑</i>${nc(p)}`; nota = `<i class="sai" title="saiu">↓</i>${nc(G.P[seg])}${G.P[seg].s !== p.s ? ` <span class="pc">${esc(G.P[seg].pos)}→${esc(p.pos)}</span>` : ""}`; }
    if (t === "gk") nota = `${esc(p.pos)} vai para o gol`;
    if (t === "gol" && seg != null && G.P[seg]) nota = `<span role="img" aria-label="assistência" title="assistência">👟</span> ${nc(G.P[seg])}`;
    if (t === "gol" && tg) nota = tg === "pen" ? "de pênalti" : "de falta";
    if (t === "pp") nota = `pênalti perdido${tg === "def" && seg != null && G.P[seg] ? ` · defesa de ${nc(G.P[seg])}` : ""}`;
    // ícone e minuto em colunas fixas; o nome aparece inteiro e a observação vem embaixo (na troca: quem entrou e, embaixo, quem saiu)
    const mi = `<span class="m">${m}'</span>`, mk = `<span class="mk">${marca[t]}</span>`;
    const nm = `<span class="nm" title="${(p.n + (nota ? " · " + nota : "")).replace(/<[^>]+>/g, "").replace(/"/g, "&quot;")}">${nome}${nota ? `<small>${nota}</small>` : ""}</span>`;
    col[l].push(`<li class="${t}">${l === "h" ? mk + mi + nm : nm + mi + mk}</li>`);
  }
  const ul = l => `<ul class="${l}">${col[l].join("") || '<li class="vazio">—</li>'}</ul>`;
  return `<div class="ev2">${ul("h")}${ul("a")}</div>`;
}
