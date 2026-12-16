// Contas da aba Calendário, sem desenho (versão web: pCal e linhaCal em calendario.js)
import {FINAL_COPA} from "@dados";
import type {Jogo, Sigla} from "@jogo/motor/tipos";
import {DIAS, MESES_L, type JogoAgenda} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";

/** os jogos separados por mês: "Março de 2026" e os jogos dele */
export function porMes(xs: JogoAgenda[]): {rot: string; jogos: JogoAgenda[]}[] {
  const ms: {rot: string; jogos: JogoAgenda[]}[] = [];
  let mes = -1;
  for (const x of xs) {
    if (x.dt.getMonth() !== mes) { mes = x.dt.getMonth(); ms.push({rot: `${MESES_L[mes]} de ${x.dt.getFullYear()}`, jogos: []}); }
    ms[ms.length - 1].jogos.push(x);
  }
  return ms;
}
/** dia (contado desde 1970) em "dd/mm": a volta de um lesionado */
export const ddmm = (n: number) => { const d = new Date(n * 864e5); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
/** o adversário do seu clube (null se ainda não definido) e onde é o jogo */
export function adversario(G: Jogo, x: JogoAgenda): {adv: Sigla | null; onde: string} {
  const adv = x.futuro ? null : x.h === G.clube ? x.a : x.h;
  return {adv, onde: x.neutro ? `(${FINAL_COPA[0]})` : x.h === G.clube ? "(casa)" : "(fora)"};
}
const RES = {V: "vitória", E: "empate", D: "derrota"};
/** o que o leitor de tela diz da linha: data, competição, adversário e resultado */
export function falaJogo(G: Jogo, x: JogoAgenda, prox: boolean): string {
  const {adv, onde} = adversario(G, x);
  return [`${DIAS[x.dt.getDay()]} ${x.dt.getDate()} de ${MESES_L[x.dt.getMonth()].toLowerCase()}`, x.rot + (x.dupla ? ", 2 jogos na semana" : ""),
    adv ? `${nomeC(adv)} ${onde}` : `adversário a definir${x.neutro ? `, ${FINAL_COPA[0]}` : ""}`,
    x.res ? `${RES[x.res.r]}, ${x.res.gp} a ${x.res.gc}${x.res.pen ? `, pênaltis ${x.res.pen}` : ""}` : prox ? "próximo jogo" : ""].filter(Boolean).join(", ");
}
