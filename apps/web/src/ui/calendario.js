// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FINAL_COPA} from "@dados";
import {G} from "../estado.js";
import {lesionado, semanasFora} from "@jogo/motor/engine/nucleo";
import {elencoDe} from "@jogo/motor/engine/mercado";
import {$, sw} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {nomeCurto} from "./painel.js";
import {DIAS, MESES_L, agendaClube as agendaClubeDe} from "@jogo/motor/consultas";

// ---------- calendário: campeonato nos fins de semana, Copa no meio da semana ----------
export {DIAS, MESES_L};
// os jogos do seu clube na temporada, em ordem de data; semana com Copa e campeonato fica marcada
export const agendaClube = () => agendaClubeDe(G);
export function linhaCal(x, prox) {
  const s = G.clube, adv = x.futuro ? null : x.h === s ? x.a : x.h, casa = x.h === s;
  const quem = adv ? `${sw(adv)}${esc(nomeC(adv))} <small>${x.neutro ? `(${FINAL_COPA[0]})` : casa ? "(casa)" : "(fora)"}</small>` : `<small>adversário a definir${x.neutro ? ` · ${FINAL_COPA[0]}` : ""}</small>`;
  const res = x.res ? `<span class="rs ${x.res.r}">${x.res.gp}×${x.res.gc}${x.res.pen ? `<small> pên. ${x.res.pen}</small>` : ""}</span>` : `<span class="rs f">${prox ? "próximo jogo" : ""}</span>`;
  return `<li class="${x.tipo}${prox ? " prox" : ""}"><span class="dt"><small>${DIAS[x.dt.getDay()]}</small><b>${x.dt.getDate()}</b></span><span class="jg"><small>${esc(x.rot)}${x.dupla ? " · <em>2 jogos na semana</em>" : ""}</small><span>${quem}</span></span>${res}</li>`;
}
export function pCal() {
  const xs = agendaClube(), prox = xs.find(x => !x.res && !x.futuro && !x.passado), cans = elencoDe(G, G.clube).filter(p => p.dg).sort((a, b) => b.dg - a.dg);
  // tela grande: uma faixa com desgaste e lesionados, outra com os meses em três colunas
  let h = `<div class="lin"><section class="card sec desg"><h3>Desgaste</h3>${cans.length ? `<p>Jogaram há pouco e têm outro jogo nesta semana: começam o próximo com menos fôlego.</p><ul>${cans.map(p => `<li>${esc(nomeCurto(p.n))} · fôlego ${100 - p.dg}</li>`).join("")}</ul>`
    : `<p>Ninguém desgastado agora. Nas semanas com dois jogos (Copa na quarta e campeonato no fim de semana), quem joga os dois começa o segundo com menos fôlego: até 80, com 90 minutos no primeiro.</p>`}</section>`;
  const les = elencoDe(G, G.clube).filter(lesionado).sort((a, b) => a.lv - b.lv), dd = n => { const d = new Date(n * 864e5); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  if (les.length) h += `<section class="card sec desg"><h3>Lesionados</h3><p>A lesão conta em semanas: numa semana com Copa e campeonato, o jogador perde os dois jogos.</p><ul>${les.map(p => { const n = semanasFora(p); return `<li>${esc(nomeCurto(p.n))} · ${n} semana${n > 1 ? "s" : ""} · volta a partir de ${dd(p.lv)}</li>`; }).join("")}</ul></section>`;
  h += `</div><div class="lin meses">`;
  let mes = -1;
  for (const x of xs) {
    if (x.dt.getMonth() !== mes) { if (mes >= 0) h += `</ul></section></div>`; mes = x.dt.getMonth(); h += `<div class="mes"><h3 class="cal-mes">${MESES_L[mes]} de ${x.dt.getFullYear()}</h3><section class="gr sec"><ul class="cal">`; }
    h += linhaCal(x, x === prox);
  }
  if (mes >= 0) h += `</ul></section></div>`;
  h += `</div>`;
  $("painel").innerHTML = h;
}
