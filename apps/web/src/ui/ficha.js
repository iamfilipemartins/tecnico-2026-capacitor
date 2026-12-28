// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {G} from "../estado.js";
import {faixaDe, faixaSobe, idadeEm} from "@jogo/motor/engine/nucleo";
import {ANO0} from "@jogo/motor/data/base";
import {LIVRE, anoBase, elencoDe, salMercado, valorDe} from "@jogo/motor/engine/mercado";
import {mapaElencos} from "@jogo/motor/engine/negociacao";
import {salTxt, virg1} from "@jogo/motor/engine/propostas";
import {pelo} from "@jogo/motor/engine/emprestimos";
import {$, camisa, camisaGoleiro, selo, sw, telaGrande} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {psHTML} from "./render.js";
import {mediaNota, virg} from "./resumos.js";
import {caixaHTML, contratosHTML, cresceAinda, investHTML, mv, patHTML, potCarreira, salCurto} from "./mercado.js";
import {buscaHTML, elencoMercHTML, negHTML, transfHTML} from "./negociacoes.js";
import {conta, nomeCurto} from "./painel.js";

// ---------- ficha do jogador: dados, temporadas no campeonato, carreira e comparação ----------
export const HAB_N = {Ref: "reflexos", Col: "colocação", Cab: "cabeceio", Pas: "passe", Dri: "drible", Fin: "finalização"};
export const fv = {id: null, cmp: null};
// temporadas no campeonato: as guardadas e a atual (que só entra no histórico no fim da temporada)
export function temporadasDe(p) {
  const xs = (p.h || "").split("|").filter(Boolean).map(l => { const [t, c, j, g, a, n] = l.split(","); return {t: 2000 + +t, c, j: +j, g: +g, a: +a, n: +n ? +n / 10 : null}; });
  const atual = G.fase === "liga" || G.fase === "playoff" || G.fase === "final";
  if (atual && (p.j || 0) > 0) xs.unshift({t: G.temp, c: p.c, j: p.j, g: p.g || 0, a: p.as || 0, n: mediaNota(p), atual: 1});
  return xs;
}
export const carreiraDe = p => { const t = p.t || [0, 0, 0, 0], a = (G.fase === "liga" || G.fase === "playoff" || G.fase === "final") && (p.j || 0) > 0; return a ? [t[0] + 1, t[1] + p.j, t[2] + (p.g || 0), t[3] + (p.as || 0)] : t; };
export function dadosFicha(p) {
  const i = idadeEm(p, anoBase(G)), fx = faixaDe(p, anoBase(G)), M = mapaElencos(G), e = M.get(p.id), meu = p.c === G.clube, cr = carreiraDe(p);
  const papel = p.c === LIVRE ? "sem clube" : p.ep ? `emprestado ${pelo(p.ep)}` : e?.chave ? "destaque do elenco" : e?.tit ? "titular" : "reserva";
  return {i, ov: Math.round(p.ce), lo: Math.max(1, Math.round(p.ce - fx)), hi: Math.min(99, Math.round(p.ce + faixaSobe(p, anoBase(G)))), pot: potCarreira(p), papel, meu,
    ct: p.c === LIVRE ? null : p.ct, sal: p.c === LIVRE ? null : p.sal || 0, val: p.c === LIVRE || p.ep ? null : valorDe(G, p), sm: salMercado(G, p),
    j: p.j || 0, g: p.g || 0, a: p.as || 0, n: mediaNota(p), cr};
}
export function fichaUm(p) {
  const d = dadosFicha(p), xs = temporadasDe(p), clube = p.c === LIVRE ? "sem clube" : nomeC(p.c);
  let h = `<header class="fh">${p.c !== LIVRE ? `<span class="fh-c">${p.s === "G" ? camisaGoleiro(p.c, "sw", {numero: p.cam, detalhes: true}) : camisa(p.c, "sw", null, {numero: p.cam, detalhes: true})}</span>` : ""}<div><h2>${esc(p.n)}</h2><p>${psHTML(p)} ${esc([clube, d.i != null ? d.i + " anos" : "", d.papel].filter(Boolean).join(" · "))}</p></div></header>`;
  h += `<div class="fn"><div><small>Overall</small><b>${selo(d.ov)}</b><i>${d.lo}–${d.hi} na temporada</i></div><div><small>Potencial</small><b>${selo(d.pot)}</b><i>${cresceAinda(p) ? "teto ao crescer" : "maior da carreira"}</i></div><div><small>Valor</small><b>${d.val != null ? virg1(d.val) : "–"}</b><i>${d.val != null ? "R$ milhões" : ""}</i></div></div>`;
  h += `<dl class="fd"><dt>Características</dt><dd>${p.hab.length ? esc(p.hab.map(x => `${x} (${HAB_N[x] || x})`).join(", ")) : "nenhuma"}</dd>` +
    (d.ct ? `<dt>Contrato</dt><dd>até ${d.ct}${p.ep ? ` (com ${esc(nomeC(p.ep))})` : ""}</dd>` : "") + (d.sal != null ? `<dt>Salário</dt><dd>${salTxt(d.sal)} (mercado: ${salTxt(d.sm)})</dd>` : `<dt>Salário de mercado</dt><dd>${salTxt(d.sm)}</dd>`) + `</dl>`;
  h += `<h3>Campeonato, temporada a temporada</h3>` + (xs.length ? `<div class="tw"><table class="fhist"><thead><tr><th>Ano</th><th>Clube</th><th>J</th><th>G</th><th>A</th><th>Nota</th></tr></thead><tbody>${xs.map(x => `<tr${x.atual ? ' class="at"' : ""}><td>${x.t}${x.atual ? "*" : ""}</td><td>${sw(x.c)}${esc(nomeC(x.c))}</td><td>${x.j}</td><td>${x.g}</td><td>${x.a}</td><td>${x.n != null ? virg(x.n.toFixed(1)) : "–"}</td></tr>`).join("")}</tbody></table></div>${xs.some(x => x.atual) ? `<p class="muted">* temporada em andamento.</p>` : ""}` : `<p class="muted">Ainda não jogou o campeonato desde o começo do seu jogo.</p>`);
  h += `<p class="fcar">Desde ${ANO0}: <b>${conta(d.cr[0], "temporada", "temporadas")}</b>, <b>${d.cr[1]}</b> jogos, <b>${d.cr[2]}</b> gols e <b>${d.cr[3]}</b> assistências no campeonato.</p>`;
  return h;
}
// lado a lado: o melhor valor de cada linha fica destacado
export function fichaComp(p, q) {
  const a = dadosFicha(p), b = dadosFicha(q);
  const lin = (rot, va, vb, ma, mb, cmp) => { const k = cmp ? cmp(ma, mb) : 0; return `<tr><th>${rot}</th><td class="${k > 0 ? "mel" : ""}">${va}</td><td class="${k < 0 ? "mel" : ""}">${vb}</td></tr>`; };
  const mais = (x, y) => (x ?? -1) - (y ?? -1), menos = (x, y) => (y ?? 1e9) - (x ?? 1e9);
  const cab = x => `<th><span class="fc-n">${psHTML(x)}<b>${esc(x.n)}</b><small>${esc(x.c === LIVRE ? "sem clube" : nomeC(x.c))}</small></span></th>`;
  return `<div class="tw"><table class="fcomp"><thead><tr><th></th>${cab(p)}${cab(q)}</tr></thead><tbody>` +
    lin("Overall", selo(a.ov), selo(b.ov), a.ov, b.ov, mais) + lin("Faixa na temporada", `${a.lo}–${a.hi}`, `${b.lo}–${b.hi}`) + lin("Potencial", selo(a.pot), selo(b.pot), a.pot, b.pot, mais) +
    lin("Idade", a.i ?? "–", b.i ?? "–", a.i, b.i, menos) + lin("Características", esc(p.hab.join("/") || "–"), esc(q.hab.join("/") || "–")) +
    lin("Salário", a.sal != null ? salCurto(a.sal) : "–", b.sal != null ? salCurto(b.sal) : "–", a.sal, b.sal, menos) + lin("Valor (mi)", a.val != null ? virg1(a.val) : "–", b.val != null ? virg1(b.val) : "–") +
    lin("Contrato", a.ct ?? "–", b.ct ?? "–") +
    `<tr class="sep"><th colspan="3">Nesta temporada (campeonato)</th></tr>` + lin("Jogos", a.j, b.j, a.j, b.j, mais) + lin("Gols", a.g, b.g, a.g, b.g, mais) + lin("Assistências", a.a, b.a, a.a, b.a, mais) +
    lin("Média de notas", a.n != null ? virg(a.n.toFixed(1)) : "–", b.n != null ? virg(b.n.toFixed(1)) : "–", a.n, b.n, mais) +
    `<tr class="sep"><th colspan="3">Desde ${ANO0} (campeonato)</th></tr>` + lin("Temporadas", a.cr[0], b.cr[0]) + lin("Jogos", a.cr[1], b.cr[1], a.cr[1], b.cr[1], mais) + lin("Gols", a.cr[2], b.cr[2], a.cr[2], b.cr[2], mais) + lin("Assistências", a.cr[3], b.cr[3], a.cr[3], b.cr[3], mais) +
    `</tbody></table></div>`;
}
// candidatos à comparação: os do seu elenco no mesmo setor (e, para o seu jogador, também os do setor)
export function opcoesComp(p) {
  const ps = elencoDe(G, G.clube).filter(x => x.id !== p.id && x.s === p.s).sort((a, b) => b.ce - a.ce);
  return `<label class="fsel"><span>Comparar com</span><select id="fCmp"><option value="">${ps.length ? "escolha um jogador do seu elenco" : "ninguém no setor"}</option>${ps.map(x => `<option value="${x.id}"${fv.cmp === x.id ? " selected" : ""}>${esc(x.n)} (${Math.round(x.ce)})</option>`).join("")}</select></label>`;
}
export function desenharFicha() {
  let el = $("ficha");
  if (fv.id == null || !G) { el?.remove(); document.body.classList.remove("comficha"); return; }
  const p = G.P[fv.id], q = fv.cmp != null ? G.P[fv.cmp] : null;
  if (!el) {
    el = document.createElement("div"); el.id = "ficha"; el.className = "ficha"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); document.body.append(el);
    el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.fx) { fv.id = null; fv.cmp = null; desenharFicha(); } if (b.dataset.fv) { fv.cmp = null; desenharFicha(); } });
    el.addEventListener("change", e => { if (e.target.id === "fCmp") { fv.cmp = e.target.value === "" ? null : +e.target.value; desenharFicha(); } });
  }
  el.setAttribute("aria-label", `Ficha de ${p.n}`);
  el.innerHTML = `<div class="fbar"><button type="button" data-fx="1">✕ Fechar</button>${q ? `<button type="button" data-fv="1">Ver só ${esc(nomeCurto(p.n))}</button>` : ""}</div><div class="fcorpo">${q ? fichaComp(p, q) + opcoesComp(p) : fichaUm(p) + opcoesComp(p)}</div>`;
  el.scrollTop = 0; document.body.classList.add("comficha");
}

export function pMerc() {
  let h = mv.msg ? `<div class="aviso">${esc(mv.msg)}</div>` : ""; mv.msg = "";
  G.lembra = 0;
  // tela grande (09-telas-grandes.css): primeiro a faixa do clube (colA), em duas metades: caixa, patrocínio e contratos
  // à esquerda; investir no clube (aberto) e negociações à direita. Depois a faixa do elenco (colB). No celular, a ordem de sempre
  h += telaGrande()
    ? `<div class="colA lin mclube"><div class="mc">${caixaHTML() + patHTML() + contratosHTML()}</div><div class="mc">${investHTML() + negHTML()}</div></div><div class="colB">`
    : `<div class="colA">${caixaHTML() + contratosHTML() + investHTML() + patHTML() + negHTML()}</div><div class="colB">`;
  h += `<div class="tools mtab"><div class="seg" role="group" aria-label="Mercado"><button type="button" data-ma="elenco" aria-pressed="${mv.aba === "elenco"}">Seu elenco</button><button type="button" data-ma="buscar" aria-pressed="${mv.aba === "buscar"}">Buscar jogadores</button></div></div>`;
  h += (mv.aba === "elenco" ? elencoMercHTML() : buscaHTML()) + transfHTML() + "</div>";
  $("painel").innerHTML = h;
  if (mv.rolar) { mv.rolar = false; document.querySelector(".pr.mr.on")?.scrollIntoView({block: "center"}); }
}
