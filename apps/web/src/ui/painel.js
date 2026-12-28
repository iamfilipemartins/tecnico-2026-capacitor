// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {vibrar} from "@plataforma";
import {ESTADIOS, FINAL_COPA, NOMES} from "@dados";
import {G, S} from "../estado.js";
import {CLUBES} from "@jogo/motor/data/base";
import {FORM, MOT, compAtual, disp, elenco, escalarAuto, faixaDe, faixaSobe, idadeEm, lesionado, semanasFora, suspenso} from "@jogo/motor/engine/nucleo";
import {EST, estDe} from "@jogo/motor/engine/estrategia";
import {ladoDe} from "@jogo/motor/engine/rodada";
import {classificacao} from "@jogo/motor/engine/tabela";
import {divDe, proximoJogo} from "@jogo/motor/engine/temporada";
import {ultimaTemp} from "@jogo/motor/engine/entressafra";
import {anoBase, insatisfeito} from "@jogo/motor/engine/mercado";
import {virg1} from "@jogo/motor/engine/propostas";
import {jogosTemp} from "@jogo/motor/engine/financas";
import {artC, doC} from "@jogo/motor/engine/pretemporada";
import {inicioDaCena} from "@jogo/motor/replay";
import {$, SETORES, camisa, camisaGoleiro, corGoleiro, faltaTxt, formacaoDe, selo, sw, swJogo} from "./base.js";
import {esc, lum, nomeC, txt} from "@jogo/motor/texto";
import {placar, previa, psHTML} from "./render.js";
import {abrirCena, atrasarFesta, cenaNaTela, deixa, emSuspense, festa, parada, pularFesta, pularParada, tempoDaCena} from "@jogo/motor/aovivo";
import {PARADAS} from "./campinho.js";
import {animarCena, cenaSVG} from "./replay.js";
import {cena3D, chegando3D, espera3D, tem3D} from "./replay3d.js";
import {comoDoGol, placarDisputa} from "@jogo/motor/narrador";
import {capEsc, cobradoresHTML, copaHTML, mediaNota, notaHTML, resumoHTML} from "./resumos.js";
import {atualizarVivo, vv} from "./vivo.js";
import {DIAS, agendaClube} from "./calendario.js";
import {conta, corPeito, desenhoCamisa, nomeCurto, temporadaTela, textoSerieC} from "@jogo/motor/consultas";

// público e renda do jogo (tela do fim da partida)
// público e renda no fim do jogo: os dois números, a ocupação do estádio e o porquê do público
export const MOT_PUB = {briga: "time brigando na tabela", nada: "time sem nada em jogo na tabela", copa: "jogo de Copa", playoff: "playoff de acesso"};
// durante o jogo: estádio e público presente (o público é definido quando o jogo começa)
// as estratégias embaixo do painel: o nome de cada time em cima; no seu lado, a seleção; no do adversário, a estratégia dele
// (fica fora do painel, que é redesenhado a cada minuto: assim a seleção não fecha no meio da escolha)
export function estVivoHTML(P) {
  const meu = ladoDe(P, G.clube), tn = l => l === "h" ? swJogo(P.h, P.a, P[l]) + `<span>${esc(nomeC(P[l]))}</span>` : `<span>${esc(nomeC(P[l]))}</span>` + swJogo(P.h, P.a, P[l]);
  const lado = l => l === meu
    ? `<div class="le ${l}"><label for="estVivo" class="tn">${tn(l)}</label><select id="estVivo">${opcoesEst(estDe(P.L[l]))}</select></div>`
    : `<div class="le ${l}"><span class="tn">${tn(l)}</span><span class="ea" id="estAdv">${esc(EST[estDe(P.L[l])].n)}</span></div>`;
  return `<div class="lest">${lado("h")}${lado("a")}<span id="estFol"></span></div>`;
}
export const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
// placar do jogo ao vivo: o mesmo do fim do jogo (as placas dos dois times nas cores deles e os gols no meio), com o tempo
// e o minuto à direita do rótulo; embaixo, o estádio e o público
export function painelVivo(P, rot, disp, m) {
  let estado;
  if (disp) { const n = placarDisputa(P); estado = `pênaltis ${n.h} × ${n.a}`; }
  else estado = m === 0 ? "vai começar" : `${vv.pausa === "intervalo" ? "intervalo" : vv.pausa ? "pausado" : m <= 45 ? "1º tempo" : "2º tempo"} · ${m}'`;
  return placar(P.h, P.a, rot, P.gh, P.ga, estado) + estadioVivo(P);
}
// gol no seu jogo (ou a cena de uma grande chance): o motor começou a comemoração (o relógio espera); a tela vibra (com replay, só
// quando a bola entra) e redesenha o painel quando a cena abre, quando a jogada se resolve e quando ela acaba
export function golNoPainel() {
  const g = vv.gol; if (!g) return;
  if (!g.rep) vibrar();
  esperaFim();
}
// substituição no seu jogo: o relógio espera a cena dela; quando ela acaba (mesmo com o jogo pausado no meio), redesenha
export function paradaNoPainel() {
  clearTimeout(vv.parT); vv.parT = setTimeout(() => { if (G && G.partida && S.aba === "jogo" && $("vivoBox")) atualizarVivo(); }, Math.max(0, (vv.parada?.ate ?? 0) - performance.now()) + 30);
}
/** toque no campinho durante uma substituição: pula o resto dela; false se não há nenhuma */
export function pularTroca() { if (!parada(vv, performance.now())) return false; pularParada(vv, performance.now()); clearTimeout(vv.parT); atualizarVivo(); return true; }
/** a bola chegou ao começo da cena do lance (ou um toque no campinho antes disso): a cena abre já; false se não era hora */
export function abreJa() { const agora = performance.now(); if (!deixa(vv, agora)) return false; abrirCena(vv, agora); atualizarVivo(); esperaFim(); return true; }
// a próxima mudança da tela: a cena abre, a jogada se resolve (é quando o placar conta o gol) e a comemoração acaba. A cena pode
// esperar pelo aparelho (atrasarFesta): na hora marcada, confere de novo
const fase = agora => deixa(vv, agora) ? "deixa" : emSuspense(vv, agora) ? "cena" : festa(vv, agora) ? "festa" : "";
function esperaFim() {
  const agora = performance.now(), era = fase(agora), g = vv.gol, r = g?.rep, ate = era === "deixa" ? r.t0 : era === "cena" ? r.t0 + (r.atraso || 0) + r.rot.tGol * r.dur : g?.ate ?? 0;
  clearTimeout(vv.golT);
  vv.golT = setTimeout(() => { const f = fase(performance.now()); if (f !== era && G && G.partida && S.aba === "jogo" && $("vivoBox")) atualizarVivo(); if (f) esperaFim(); }, Math.max(0, ate - agora) + (era === "festa" ? 30 : 4));
}
// replay do gol: a cena do motor logo abaixo do placar enquanto dura a comemoração; nesse tempo o bloco do jogo mostra só
// o placar (classe emrep: estratégias, relógio, eventos e estatísticas somem). O seu time ataca para cima; o gol do
// adversário, para baixo. A tela pode ser refeita no meio da cena (pausa, troca de aba): ela continua de onde estava
let cenaViva = null;
const ESPERA_3D = 2500;  // ms: quanto o primeiro lance espera, no máximo, pelo 3D
// o que aparece na cena quando a jogada se resolve
const GRITOS = {gol: "GOOOL!", def: "DEFENDEU!", trave: "NA TRAVE!", fora: "PRA FORA!", linha: "TIROU!"};
export function pararReplay() { if (cenaViva) cenaViva.parar(); cenaViva = null; }
export function replayNaTela(P) {
  const el = $("vivoRep"); if (!el) return;
  const agora = performance.now(), r = cenaNaTela(vv, agora);
  if (!r) { $("vivoBox")?.classList.remove("emrep", "emdisp"); if (el.dataset.k) { pararReplay(); el.hidden = true; el.innerHTML = ""; el.dataset.k = ""; } return; }
  $("vivoBox")?.classList.add("emrep");
  $("vivoBox")?.classList.toggle("emdisp", r.rot.disp != null);
  const chave = `${r.rot.disp ?? ""}|${r.rot.ch ?? ""}|${r.rot.i}|${r.t0}`, suspense = emSuspense(vv, agora);
  // a mesma cena: quando a jogada se resolve, o rodapé diz no que deu
  if (el.dataset.k === chave && el.firstChild) { const t = el.querySelector(".repl span"); if (!suspense && t && el.dataset.fim && t.textContent !== el.dataset.fim) t.textContent = el.dataset.fim; return; }
  pararReplay();
  // nas camisas, o número de cada um; o nome, só de quem a frase do narrador cita (na disputa de pênaltis, o cobrador e o
  // goleiro; na grande chance, quem finalizou e, se ele defendeu, o goleiro; no pênalti perdido, o cobrador e o goleiro)
  const rot = r.rot, cob = rot.disp != null, cha = rot.ch != null ? P.ch[rot.ch] : null, inv = rot.l !== ladoDe(P, G.clube), s = P[rot.l], e = cob || cha ? null : P.ev[rot.i];
  const pp = e && e[1] === "pp", min = cha ? cha[0] : e ? e[0] : 0;
  const autor = G.P[cob ? P.pen.seq[rot.disp][1] : cha ? cha[3] : e[2]], citaGoleiro = cob || pp || (cha ? cha[2] === "def" : comoDoGol(G, P, rot.i).modelo.includes("{g}"));
  const numeros = {}, rotulos = {};
  for (const a of rot.atores) if (a.id != null) { const p = G.P[a.id]; if (p.cam) numeros[a.k] = p.cam; if (a.papel === "a" || a.papel === "b" || (a.papel === "g" && citaGoleiro)) rotulos[a.k] = nomeCurto(p.n); }
  el.dataset.k = chave; el.hidden = false; el.classList.toggle("inv", inv);
  // até a jogada se resolver, o rodapé só diz de quem é o ataque
  const ini = cob ? null : inicioDaCena(rot).parada, ataque = `${ini ? `${PARADAS[ini]} para ${artC(s)}` : `Ataque ${doC(s)}`}`;
  el.setAttribute("aria-label", cob ? `Cobrança de pênalti de ${autor.n}, ${doC(s)}. Toque para pular` : `${ataque}, aos ${min} minutos. Toque para pular`);
  const fim = el.dataset.fim = cob ? `Pênaltis · ${nomeCurto(autor.n)} (${nomeC(s)})` : cha ? `Chance · ${min}' · ${nomeCurto(autor.n)} (${nomeC(s)})` : pp ? `Pênalti · ${min}' · ${nomeCurto(autor.n)} (${nomeC(s)})` : `Replay · ${min}' · gol ${doC(s)}`, rodape = suspense ? `${min}' · ${ataque}` : fim, grito = GRITOS[rot.fim || "gol"];
  // em 3D; sem WebGL, a cena vista de cima. Se o 3D ainda está sendo preparado, a cena espera um pouco por ele
  const abre = () => {
    const desde = tempoDaCena(r, performance.now());
    if (tem3D()) { cenaViva = cena3D(el, G, rot, {numeros, rotulos, rodape, grito, dur: r.dur, desde, atrasar: ms => atrasarFesta(vv, r, ms, performance.now()), aoGol: vibrar}); return; }
    // quem está com a camisa 1 aparece com o desenho dela (listras, faixas)
    const um = rot.cores.um, desenhos = {at: um.at && desenhoCamisa(um.at), def: um.def && desenhoCamisa(um.def)}, peito = {at: um.at && corPeito(um.at), def: um.def && corPeito(um.def)};
    el.innerHTML = cenaSVG(rot, {inv, numeros, rotulos, desenhos, peito, rodape, grito});
    cenaViva = animarCena(el, rot, {inv, dur: r.dur, desde, aoGol: vibrar});
  }, chegando = chegando3D();
  if (!chegando) return abre();
  let esperando = true; atrasarFesta(vv, r, ESPERA_3D, agora); espera3D(el, rodape);
  const chega = () => { const foi = performance.now() - agora; esperando = false; atrasarFesta(vv, r, foi - ESPERA_3D, performance.now()); };
  cenaViva = {parar() { if (esperando) chega(); }};
  Promise.race([chegando, new Promise(f => setTimeout(f, ESPERA_3D - 100))]).then(() => { if (esperando) { chega(); abre(); } });
}
// toque no replay: pula o resto da comemoração
export function pularReplay() { pularFesta(vv, performance.now()); clearTimeout(vv.golT); atualizarVivo(); }
export const estadioVivo = P => P.pub ? `<p class="estd"><span>${esc(P.neutro ? FINAL_COPA[0] : ESTADIOS[P.h]?.[0] || "")}</span><span><b>${P.pub.toLocaleString("pt-BR")}</b> torcedores</span></p>` : "";
export function pubHTML(j) {
  if (!j.pu) return "";
  const oc = j.cp ? Math.min(100, Math.round(j.pu / j.cp * 100)) : null, mil = x => x.toLocaleString("pt-BR");
  const rd = j.rd >= 0.95 ? `<i>R$</i>${virg1(j.rd)}<i>mi</i>` : `<i>R$</i>${Math.round(j.rd * 1000)}<i>mil</i>`;
  const porque = [j.cl ? "clássico" : "", MOT_PUB[j.mt] || ""].filter(Boolean).join(" · ");
  return `<div class="stt bilh"><div><small>Público</small><b>${mil(j.pu)}</b></div><div class="r"><small>Renda${j.neutro ? " (dividida)" : ` ${esc(artC(j.h).split(" ")[0] === "a" ? "da" : "do")} ${esc(nomeC(j.h))}`}</small><b>${rd}</b></div>` +
    (oc != null ? `<i class="pb" style="--p:${oc}%" title="${oc}% de ${mil(j.cp)} lugares${porque ? ` · ${porque}` : ""}"></i>` : "") + `<p class="est">${esc(j.neutro ? `${FINAL_COPA[0]}, ${FINAL_COPA[2]}` : ESTADIOS[j.h]?.[0] || "")}</p></div>`;
}

export const opcoesEst = sel => Object.entries(EST).map(([k, e]) => `<option value="${k}"${k === sel ? " selected" : ""}>${e.n}</option>`).join("");
export const DESC_EST = {
  equilibrado: "Equilibrado: o time joga no seu nível normal, sem se expor nem cansar a mais.",
  ataque: "Ataque total: mais gols a favor, ideal para buscar o resultado.",
  retranca: "Retranca: sofre menos gols, ideal para segurar o placar ou um empate contra um time mais forte.",
  posse: "Posse de bola: controla o jogo e cansa menos, ainda melhor com o meio-campo superior."};
// prancheta: os titulares no campo, na formação escalada (ataque em cima, goleiro embaixo), com camisa, número e força
export const LINHAS_CAMPO = `<svg class="cal" viewBox="0 0 100 118" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.4" vector-effect="non-scaling-stroke">
  <rect x="3" y="2.5" width="94" height="113" vector-effect="non-scaling-stroke"/><path d="M3 59H97" vector-effect="non-scaling-stroke"/><ellipse cx="50" cy="59" rx="11" ry="9.3" vector-effect="non-scaling-stroke"/>
  <path d="M24 2.5V19H76V2.5M37 2.5V8H63V2.5M41 19Q50 26 59 19M24 115.5V99H76V115.5M37 115.5V110H63V115.5M41 99Q50 92 59 99" vector-effect="non-scaling-stroke"/></g></svg>`;
// nome curto (campinho e cobradores): "Juan Rios" vira "J. Rios"; sobrenome longo fica sozinho
export {nomeCurto, conta};
export function campinhoHTML(ids) {
  // o número na cor que se lê no centro do peito; nas camisas com desenho, com um contorno na cor oposta
  const cor = txt(corPeito(G.clube)), sombra = desenhoCamisa(G.clube) ? `;text-shadow:${[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => `${x}px ${y}px 0 ${cor === "#fff" ? "#111" : "#fff"}`).join(",")}` : "", por = {G: [], D: [], M: [], A: []};
  for (const id of ids) por[G.P[id].s]?.push(G.P[id]);
  const curto = nomeCurto;
  const tk = p => { const gk = p.s === "G", k = gk ? corGoleiro(G.clube) : null;
    return `<div class="tk${disp(p) ? "" : " off"}${gk ? " gk" : ""}"><span class="cm">${gk ? camisaGoleiro(G.clube, "tc") : camisa(G.clube, "tc")}${p.cam ? `<i style="color:${gk ? txt(k) : cor + sombra}">${p.cam}</i>` : ""}${selo(p.f)}</span><span class="tn">${capEsc() === p.id ? '<b class="cap" title="capitão">C</b>' : ""}${esc(curto(p.n))}</span></div>`; };
  const filas = ["A", "M", "D", "G"].map(s => `<div class="fila">${por[s].map(tk).join("")}</div>`).join("");
  return `<div class="campinho" role="img" aria-label="${esc(ids.length ? `Em campo, ${formacaoDe(ids)}: ${ids.map(id => G.P[id].n).join(", ")}` : "Ninguém escalado")}">${LINHAS_CAMPO}${ids.length ? filas : '<p class="vazio">Escolha os titulares na lista abaixo.</p>'}</div>`;
}
// fôlego para o próximo jogo: 100 descansado; menos, quem jogou há pouco e tem outro jogo na mesma semana (goleiro não cansa)
export function folegoHTML(p) {
  if (p.s === "G") return `<span class="fo vz" aria-hidden="true"></span>`;
  const f = 100 - (p.dg || 0), n = f >= 100 ? "ok" : f >= 90 ? "md" : "bx";
  return `<span class="fo ${n}" title="fôlego ${f} de 100${f < 100 ? ": jogou há pouco e tem outro jogo nesta semana" : ""}"><b>${f}</b><i style="--f:${f}%"></i></span>`;
}
// números da temporada inteira numa linha (campeonato e Copa): jogos, gols, assistências e cartões (quando tem)
export function statsLinha(p) {
  const j = jogosTemp(p), g = (p.g || 0) + (p.kg || 0), as = (p.as || 0) + (p.ka || 0), ca = (p.ca || 0) + (p.kam || 0), cv = (p.cv || 0) + (p.kvm || 0);
  const c = (v, rot, cls = "") => `<span${cls ? ` class="${cls}"` : ""}><b>${v}</b> ${rot}</span>`;
  return `<span class="lst">${c(j, j === 1 ? "jogo" : "jogos")}${c(g, g === 1 ? "gol" : "gols")}${c(as, "assist.")}` +
    `${ca || cv ? `<span title="${ca} amarelo${ca === 1 ? "" : "s"} e ${cv} vermelho${cv === 1 ? "" : "s"}">${ca ? `<b>${ca}</b><i class="cartao am"></i>` : ""}${cv ? `<b>${cv}</b><i class="cartao vm"></i>` : ""}</span>` : ""}</span>`;
}
export function pEsc() {
  if (G.autoEsc !== false) G.esc = escalarAuto(G, G.clube, G.form);
  const el = elenco(G, G.clube), sel = new Set(G.esc), n = G.esc.length, px = proximoJogo(G);
  const faltas = faltaTxt(G.esc), ok = n === 11 && G.esc.filter(id => G.P[id].s === "G").length === 1 && !faltas;
  const stTxt = S.avisoEsc || `${n} de 11 · ${n ? formacaoDe(G.esc) : "–"}${faltas ? ` · ainda precisa de ${faltas}` : ""}`; S.avisoEsc = "";
  // tela grande (09-telas-grandes.css): primeiro a faixa da partida (colA: próximo jogo e a tática em quatro partes),
  // depois a do elenco (colB), com os setores em colunas: duas pilhas (goleiros e defensores; meio e ataque) ou quatro
  // o espaço entre as abas e o próximo jogo vem de um recuo (padding) do bloco, que não some por colapso de margem
  let h = `<div class="colA${px ? " comprox" : ""}">${px ? previa(px) : ""}`;
  h += `<section class="pn tatica sec"><div class="tat-a"><div class="tat-sel"><span class="par"><label for="form">Formação</label><select id="form">${Object.keys(FORM).map(f => `<option${f === G.form ? " selected" : ""}>${f}</option>`).join("")}</select></span><span class="par"><label for="est">Estratégia</label><select id="est">${opcoesEst(estDe({est: G.est}))}</select></span></div><p class="estdesc">${esc(DESC_EST[estDe({est: G.est})])}</p></div><div class="tat-b">${cobradoresHTML()}</div><div class="tat-c">${campinhoHTML(G.esc)}</div><div class="tat-d"><div class="tools"><button type="button" id="auto">Escalar melhores</button><button type="button" id="autoTog" aria-pressed="${G.autoEsc !== false}">Automática: ${G.autoEsc !== false ? "ligada" : "desligada"}</button><span class="st${ok ? "" : " bad"}" role="status">${esc(stTxt)}</span></div><p class="muted nota">${G.autoEsc !== false ? "A escalação automática escolhe os melhores disponíveis antes de cada rodada (fora suspensos e lesionados). Toque num jogador para assumir o controle." : "Você escala manualmente: suspensos e lesionados ficam de fora sozinhos."}</p></div></section>`;
  h += `</div><div class="colB"><div class="pilha">`;
  for (const [s, nome] of SETORES) {
    if (s === "M") h += `</div><div class="pilha">`;
    const ps = el.filter(p => p.s === s).sort((a, b) => sel.has(b.id) - sel.has(a.id) || b.f - a.f);
    h += `<div class="gr g-${s}"><h3>${nome}<span class="cols" aria-hidden="true"><span class="c-fo">${s === "G" ? "" : "fôlego"}</span><span class="c-f">força</span></span></h3>${ps.map(p => {
      const naCopaJa = compAtual() === "copa", st = lesionado(p) ? `Lesionado (${semanasFora(p)} sem.)` : suspenso(p) ? (naCopaJa ? "Suspenso na Copa" : "Suspenso") : (naCopaJa ? p.sus : p.ksus) ? (naCopaJa ? "suspenso no campeonato" : "suspenso na Copa") : "";
      const idade = idadeEm(p, anoBase(G)), promessa = idade != null && idade <= MOT.cresceAte && p.pot >= p.ce + 3;
      // linha de altura fixa: o mais importante primeiro (o fim pode virar reticências)
      const info = [st, ultimaTemp(G, p) ? "última temporada" : "", p.ep ? "emprestado" : "", insatisfeito(G, p) && !p.ep ? "salário baixo" : "", idade != null ? idade + " anos" : "", promessa ? `pot. ${p.pot}` : "", p.hab.join("/")].filter(Boolean).join(" · ");
      const fx = faixaDe(p, anoBase(G)), lo = Math.max(1, Math.round(p.ce - fx)), hi = Math.min(99, Math.round(p.ce + faixaSobe(p, anoBase(G)))), seta = p.fx > p.ce + 1 ? '<span class="up" title="em alta">▲</span>' : p.fx < p.ce - 1 ? '<span class="dn" title="em baixa">▼</span>' : "";
      return `<button type="button" class="pr pe${sel.has(p.id) ? " on" : ""}${disp(p) ? "" : " off"}" data-id="${p.id}" aria-pressed="${sel.has(p.id)}"${disp(p) ? "" : " disabled"}><span class="ck">${sel.has(p.id) ? "✓" : ""}</span><span class="psn">${psHTML(p)}${p.cam ? `<b class="num" title="número da camisa">${p.cam}</b>` : ""}</span><span class="nm"><b>${esc(p.n)}${p.f >= 88 ? ' <span class="star">★</span>' : ""}</b><small>${esc(info)}</small></span>${folegoHTML(p)}<span class="f"><span>${selo(p.f)}</span><small title="faixa da forma${seta ? (p.fx > p.ce ? ", em alta" : ", em baixa") : ""}">${seta}${lo}–${hi}</small></span>${statsLinha(p)}</button>`;
    }).join("")}</div>`;
  }
  h += "</div></div>";
  $("painel").innerHTML = h;
}
export function pTab() {
  const seg = `<div class="tools"><div class="seg" role="group" aria-label="Competição"><button type="button" data-d="A" aria-pressed="${S.divTab === "A"}">Série A</button><button type="button" data-d="B" aria-pressed="${S.divTab === "B"}">Série B</button><button type="button" data-d="C" aria-pressed="${S.divTab === "C"}">Copa</button></div></div>`;
  if (S.divTab === "C") { $("painel").innerHTML = (G.fase === "fim" && G.resumo ? resumoHTML() : "") + seg + `<div class="copa">${copaHTML()}</div>`; return; }
  const t = G.fase === "mercado" && G.final ? G.final[S.divTab] : classificacao(G, S.divTab), z = i => S.divTab === "A" ? (i >= 16 ? "z-dn" : "") : (i < 2 ? "z-up" : i < 6 ? "z-po" : i >= 16 ? "z-dn" : "");
  let h = seg + `<div class="colA">`;
  const fim = G.fase === "mercado" && G.final, jog = t[0]?.j || 0, minha = S.divTab === divDe(G, G.clube);
  const estado = fim ? `classificação final de ${G.temp}` : G.fase === "playoff" ? "fase de pontos encerrada · playoff de acesso" : G.fase === "fim" || G.fase === "final" || jog >= 38 ? "classificação final" : jog ? `${jog} de 38 rodadas` : "antes da 1ª rodada";
  h += `<div class="tb-cab"><h2>Série ${S.divTab} ${temporadaTela(G)}</h2><span>${estado}</span></div>`;
  // próximo jogo do seu time no campeonato (o adversário fica destacado na tabela)
  const px = minha && G.fase === "liga" ? agendaClube().find(x => x.tipo === "liga" && !x.res && !x.passado) : null, adv = px ? (px.h === G.clube ? px.a : px.h) : null;
  if (px) h += `<p class="tb-prox"><span class="muted">Próximo jogo · ${px.r + 1}ª rodada · ${DIAS[px.dt.getDay()]} ${String(px.dt.getDate()).padStart(2, "0")}/${String(px.dt.getMonth() + 1).padStart(2, "0")}</span><b>${sw(px.h)}${esc(nomeC(px.h))} × ${sw(px.a)}${esc(nomeC(px.a))}</b></p>`;
  const forma = x => { const u = (G.seq?.[x.s] || "").slice(-5); return `<td class="forma" aria-label="${u ? `Últimos jogos: ${[...u].map(r => ({V: "vitória", E: "empate", D: "derrota"})[r]).join(", ")}` : "Sem jogos ainda"}">${[...u].map(r => `<i class="f-${r}"></i>`).join("")}</td>`; };
  h += `<div class="tw tb"><table><thead><tr><th class="n">#</th><th>Clube</th><th class="n">P</th><th class="n">V</th><th class="n">E</th><th class="n">D</th><th class="n">SG</th><th class="forma">Últimos</th></tr></thead><tbody>${t.map((x, i) => `<tr class="${z(i)}${x.s === G.clube ? " eu" : ""}${x.s === adv ? " adv" : ""}"><td class="n pos">${i + 1}</td><td class="cl">${sw(x.s)}${esc(nomeC(x.s))}</td><td class="n"><b>${x.p}</b></td><td class="n">${x.v}</td><td class="n">${x.e}</td><td class="n">${x.d}</td><td class="n">${x.sg > 0 ? "+" : ""}${x.sg}</td>${forma(x)}</tr>`).join("")}</tbody></table></div>`;
  h += `<div class="leg">${S.divTab === "A" ? '<span><i style="background:var(--loss)"></i>rebaixamento</span>' : '<span><i style="background:var(--win)"></i>acesso direto</span><span><i style="background:#e0b000"></i>playoff</span><span><i style="background:var(--loss)"></i>rebaixamento para a C</span>'}` +
    `<span class="lf"><i class="f-V"></i>vitória</span><span class="lf"><i class="f-E"></i>empate</span><span class="lf"><i class="f-D"></i>derrota</span>${adv ? '<span><i class="ladv"></i>próximo adversário</span>' : ""}</div>`;
  if (S.divTab === "B" && textoSerieC(G)) h += `<p class="muted serie-c">${esc(textoSerieC(G))}</p>`;
  h += `</div>`;
  // estatísticas: em tela grande, uma faixa embaixo da classificação, duas por linha (artilharia e assistências; cartões e notas)
  h += `<div class="lin">`;
  const daTab = new Set(t.map(x => x.s)), art = G.P.filter(p => daTab.has(p.c) && p.g > 0).sort((a, b) => b.g - a.g || a.j - b.j).slice(0, 10);
  h += `<section class="rk"><h3 class="sec">Artilharia da Série ${S.divTab}</h3>${art.length ? `<div class="tw"><table><tbody>${art.map((p, i) => `<tr class="${p.c === G.clube ? "eu" : ""}"><td class="n pos">${i + 1}</td><td>${esc(p.n)}<br><span class="muted" style="font-size:13px">${sw(p.c)}${esc(nomeC(p.c))}</span></td><td class="n"><b>${p.g}</b> gols</td><td class="n muted">${p.j} J</td></tr>`).join("")}</tbody></table></div>` : '<p class="muted">Ainda sem gols.</p>'}</section>`;
  const gar = G.P.filter(p => daTab.has(p.c) && p.as > 0).sort((a, b) => b.as - a.as || a.j - b.j).slice(0, 10);
  h += `<section class="rk"><h3 class="sec">Assistências da Série ${S.divTab}</h3>${gar.length ? `<div class="tw"><table><tbody>${gar.map((p, i) => `<tr class="${p.c === G.clube ? "eu" : ""}"><td class="n pos">${i + 1}</td><td>${esc(p.n)}<br><span class="muted" style="font-size:13px">${sw(p.c)}${esc(nomeC(p.c))}</span></td><td class="n"><b>${p.as}</b> assist.</td><td class="n muted">${p.j} J</td></tr>`).join("")}</tbody></table></div>` : '<p class="muted">Nenhuma assistência ainda.</p>'}</section>`;
  const lin = (p, i, v) => `<tr class="${p.c === G.clube ? "eu" : ""}"><td class="n pos">${i + 1}</td><td>${esc(p.n)}<br><span class="muted" style="font-size:13px">${sw(p.c)}${esc(nomeC(p.c))}</span></td><td class="n">${v}</td><td class="n muted">${p.j} J</td></tr>`;
  const car = G.P.filter(p => daTab.has(p.c) && (p.ca || p.cv)).sort((a, b) => (b.cv || 0) - (a.cv || 0) || (b.ca || 0) - (a.ca || 0)).slice(0, 10);
  h += `<section class="rk"><h3 class="sec">Cartões da Série ${S.divTab}</h3>${car.length ? `<div class="tw"><table><tbody>${car.map((p, i) => lin(p, i, `<b>${p.ca || 0}</b><i class="cartao am"></i> <b>${p.cv || 0}</b><i class="cartao vm"></i>`)).join("")}</tbody></table></div>` : '<p class="muted">Ninguém levou cartão ainda.</p>'}</section>`;
  const med = G.P.filter(p => daTab.has(p.c) && (G.nt?.[p.id]?.[1] || 0) >= Math.max(3, Math.floor(G.rod / 3))).sort((a, b) => mediaNota(b) - mediaNota(a)).slice(0, 10);
  h += `<section class="rk"><h3 class="sec">Melhores notas da Série ${S.divTab}</h3>${med.length ? `<div class="tw"><table><tbody>${med.map((p, i) => lin(p, i, notaHTML(Math.round(mediaNota(p) * 10) / 10))).join("")}</tbody></table></div><p class="muted" style="font-size:13px">Média das notas no campeonato, com pelo menos um terço dos jogos.</p>` : '<p class="muted">As notas aparecem depois das primeiras rodadas.</p>'}</section></div>`;
  $("painel").innerHTML = (G.fase === "fim" && G.resumo ? resumoHTML() : "") + h;
}
// abrir o arquivo do jogo (o campo de arquivo fica escondido atrás de um botão) e colar um código
export const botaoAbrir = `<label class="botao" for="impArq">Abrir arquivo do jogo</label><input class="arq" type="file" id="impArq" accept=".json,application/json,.txt,text/plain">`;
export const colarCodigo = `<textarea id="impJogo" spellcheck="false" placeholder="Cole aqui o código do jogo (começa com T26)."></textarea><div class="tools"><button type="button" id="impCarregar">Carregar código</button></div>`;
// quem mais fez gols e quem mais jogou no seu time nesta temporada
export function destaquesTime() {
  const gt = p => (p.g || 0) + (p.kg || 0), el = elenco(G, G.clube), art = el.filter(p => gt(p) > 0).sort((a, b) => gt(b) - gt(a) || jogosTemp(a) - jogosTemp(b))[0], mais = el.filter(p => jogosTemp(p) > 0).sort((a, b) => jogosTemp(b) - jogosTemp(a) || b.f - a.f)[0];
  if (!art && !mais) return "";
  return `<ul class="dest">${art ? `<li><span class="muted">Artilheiro</span><b>${esc(art.n)}</b><span>${gt(art)} gol${gt(art) === 1 ? "" : "s"}</span></li>` : ""}${mais ? `<li><span class="muted">Mais jogos</span><b>${esc(mais.n)}</b><span>${jogosTemp(mais)} jogo${jogosTemp(mais) === 1 ? "" : "s"}</span></li>` : ""}</ul>`;
}
// histórico do clube: títulos, cada temporada (campeonato e Copa) e os maiores artilheiros
export function historicoHTML() {
  const H = G.hist || [], tit = [["Série A", r => r.campA === (r.clube ?? G.clube)], ["Série B", r => r.campB === (r.clube ?? G.clube)], [`${NOMES.copa}`, r => r.campC === (r.clube ?? G.clube)]]
    .map(([n, f]) => [n, H.filter(f).map(r => r.temp)]).filter(x => x[1].length);
  const art = Object.values(G.hc || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (!H.length && !art.length) return "";
  let h = `<section class="sec hist"><h2>Histórico</h2>`;
  h += tit.length ? `<ul class="dest tit">${tit.map(([n, anos]) => `<li><span aria-hidden="true">🏆</span><b>${anos.length}× ${n}</b><span>${anos.join(", ")}</span></li>`).join("")}</ul>` : `<p class="muted">Nenhum título ainda.</p>`;
  if (H.length) h += `<div class="tw"><table><thead><tr><th>Ano</th><th>Campanha</th><th>Copa</th><th class="hs">Campeão da A</th></tr></thead><tbody>${H.map(r => `<tr><td>${r.temp}</td><td>${r.clube && r.clube !== G.clube ? `${esc(nomeC(r.clube))}: ` : ""}${r.pos}º na Série ${r.div}, ${r.pts} pts${r.promovidos.includes(r.clube ?? G.clube) && r.div === "B" ? " · subiu" : r.rebaixados.includes(G.clube) ? " · caiu" : r.sobemC && r.caemB.includes(r.clube ?? G.clube) ? " · caiu para a C" : ""}</td><td>${esc(r.copa || "–")}</td><td class="hs">${esc(nomeC(r.campA))}</td></tr>`).join("")}</tbody></table></div>`;
  if (art.length) h += `<h3 class="sec">Maiores artilheiros do clube</h3><div class="tw"><table><tbody>${art.map(([n, g], i) => `<tr><td class="n pos">${i + 1}</td><td>${esc(n)}</td><td class="n"><b>${g}</b> gols</td></tr>`).join("")}</tbody></table></div><p class="muted" style="font-size:13px">Gols pelo clube no campeonato e na Copa, nas temporadas encerradas.</p>`;
  return h + `</section>`;
}
