// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FINAL_COPA, NOMES} from "@dados";
import {G} from "../estado.js";
import {lesionado, semanasFora} from "@jogo/motor/engine/nucleo";
import {calendario} from "@jogo/motor/engine/tabela";
import {divDe} from "@jogo/motor/engine/temporada";
import {elencoDe} from "@jogo/motor/engine/mercado";
import {COPA, diaCopa, diaRodada} from "@jogo/motor/engine/copa";
import {$, sw} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {nomeCurto} from "./painel.js";

// ---------- calendário: campeonato nos fins de semana, Copa no meio da semana ----------
export const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const MESES_L = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
// os jogos do seu clube na temporada, em ordem de data; semana com Copa e campeonato fica marcada
export function agendaClube() {
  const s = G.clube, d = divDe(G, s), cal = calendario(G)[d], ano = G.temp, xs = [], C = G.copa;
  cal.forEach((jogos, r) => {
    const par = jogos.find(([h, a]) => h === s || a === s); if (!par) return;
    const c = r < G.rod ? G.camp[r] : null;
    xs.push({dt: diaRodada(ano, r, par[0], par[1]), tipo: "liga", rot: `Série ${d} · ${r + 1}ª rodada`, h: par[0], a: par[1], r, res: c?.r ? {gp: c.gp, gc: c.gc, r: c.r} : null, passado: r < G.rod});
  });
  if (C) COPA.slots.forEach((sls, k) => sls.forEach((sl, perna) => {
    const neutro = sls.length === 1, dt = diaCopa(ano, sl), rot = `${NOMES.copa} · ${COPA.nomes[k]}${neutro ? "" : perna ? " · volta" : " · ida"}`;
    const feito = C.res.find(x => x.fase === k)?.jogos.find(j => j.h === s || j.a === s), atual = k === C.fase ? C.jogos.findIndex(j => j.includes(s)) : -1;
    // resultado do ponto de vista do seu time; com pênaltis, o r diz quem passou
    const res = (gh, ga, casa, pen, passou) => { const gp = casa ? gh : ga, gc = casa ? ga : gh; return {gp, gc, r: pen ? (passou ? "V" : "D") : gp > gc ? "V" : gp < gc ? "D" : "E", pen}; };
    let e = null;
    if (feito && (feito.legs || !perna)) {
      const passou = feito.gh > feito.ga || (feito.gh === feito.ga && feito.pen?.v === "h") ? feito.h === s : feito.a === s;
      const penTxt = feito.pen ? (feito.h === s ? `${feito.pen.h}-${feito.pen.a}` : `${feito.pen.a}-${feito.pen.h}`) : null;
      if (!feito.legs) e = {dt, tipo: "copa", rot, h: feito.h, a: feito.a, neutro, res: res(feito.gh, feito.ga, feito.h === s, penTxt, passou)};
      else { const [h, a] = perna ? [feito.a, feito.h] : [feito.h, feito.a], l = feito.legs[perna]; e = {dt, tipo: "copa", rot, h, a, res: res(perna ? l[1] : l[0], perna ? l[0] : l[1], h === s, perna ? penTxt : null, passou)}; }
    } else if (atual >= 0) {
      const [h0, a0] = C.jogos[atual], [h, a] = perna && !neutro ? [a0, h0] : [h0, a0];
      if (!neutro && perna === 0 && C.perna === 1 && C.ida) e = {dt, tipo: "copa", rot, h, a, res: res(C.ida[atual][0], C.ida[atual][1], h === s, null)};
      else e = {dt, tipo: "copa", rot, h, a, neutro};
    } else if (k > C.fase && (C.fase === 0 ? C.diretos.includes(s) || C.jogos.some(j => j.includes(s)) : C.vivos.includes(s))) e = {dt, tipo: "copa", rot: rot + " (se avançar)", futuro: true, neutro};
    if (!e) return;
    xs.push(e);
    const mesma = xs.filter(x => x.tipo === "liga" && (x.r === sl - 1 || x.r === sl));
    for (const x of mesma) x.dupla = true;
    if (mesma.length) e.dupla = true;
  }));
  return xs.sort((a, b) => a.dt - b.dt);
}
export function linhaCal(x, prox) {
  const s = G.clube, adv = x.futuro ? null : x.h === s ? x.a : x.h, casa = x.h === s;
  const quem = adv ? `${sw(adv)}${esc(nomeC(adv))} <small>${x.neutro ? `(${FINAL_COPA[0]})` : casa ? "(casa)" : "(fora)"}</small>` : `<small>adversário a definir${x.neutro ? ` · ${FINAL_COPA[0]}` : ""}</small>`;
  const res = x.res ? `<span class="rs ${x.res.r}">${x.res.gp}×${x.res.gc}${x.res.pen ? `<small> pên. ${x.res.pen}</small>` : ""}</span>` : `<span class="rs f">${prox ? "próximo jogo" : ""}</span>`;
  return `<li class="${x.tipo}${prox ? " prox" : ""}"><span class="dt"><small>${DIAS[x.dt.getDay()]}</small><b>${x.dt.getDate()}</b></span><span class="jg"><small>${esc(x.rot)}${x.dupla ? " · <em>2 jogos na semana</em>" : ""}</small><span>${quem}</span></span>${res}</li>`;
}
export function pCal() {
  const xs = agendaClube(), prox = xs.find(x => !x.res && !x.futuro && !x.passado), cans = elencoDe(G, G.clube).filter(p => p.dg).sort((a, b) => b.dg - a.dg);
  let h = `<section class="card sec desg"><h3>Desgaste</h3>${cans.length ? `<p>Jogaram há pouco e têm outro jogo nesta semana: começam o próximo com menos fôlego.</p><ul>${cans.map(p => `<li>${esc(nomeCurto(p.n))} · fôlego ${100 - p.dg}</li>`).join("")}</ul>`
    : `<p>Ninguém desgastado agora. Nas semanas com dois jogos (Copa na quarta e campeonato no fim de semana), quem joga os dois começa o segundo com menos fôlego: até 80, com 90 minutos no primeiro.</p>`}</section>`;
  const les = elencoDe(G, G.clube).filter(lesionado).sort((a, b) => a.lv - b.lv), dd = n => { const d = new Date(n * 864e5); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  if (les.length) h += `<section class="card sec desg"><h3>Lesionados</h3><p>A lesão conta em semanas: numa semana com Copa e campeonato, o jogador perde os dois jogos.</p><ul>${les.map(p => { const n = semanasFora(p); return `<li>${esc(nomeCurto(p.n))} · ${n} semana${n > 1 ? "s" : ""} · volta a partir de ${dd(p.lv)}</li>`; }).join("")}</ul></section>`;
  let mes = -1;
  for (const x of xs) {
    if (x.dt.getMonth() !== mes) { if (mes >= 0) h += `</ul></section>`; mes = x.dt.getMonth(); h += `<h3 class="cal-mes">${MESES_L[mes]} de ${x.dt.getFullYear()}</h3><section class="gr sec"><ul class="cal">`; }
    h += linhaCal(x, x === prox);
  }
  if (mes >= 0) h += `</ul></section>`;
  $("painel").innerHTML = h;
}
