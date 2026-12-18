// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {G} from "../estado.js";
import {JOGO} from "../marca.js";
import {CLUBES} from "@jogo/motor/data/base";
import {NOMES_POS, faltaTxt as faltaTxtDe, faltamQtd as faltamQtdDe, qtd} from "@jogo/motor/comandos";
import {GOL_CORES, SETORES, compProx as compProxDe, corGoleiro, corLab, desenhoCamisa, distCor, escurecer, uniformesDoJogo, formacaoDe as formacaoDeDe, nivel, pct, pct100} from "@jogo/motor/consultas";

// ---------- estado da página ----------
export const compProx = () => compProxDe(G);
export function $(id) { return document.getElementById(id); }
// tela grande (computador): o mesmo limite de 09-telas-grandes.css
export const TELA_GRANDE = "(min-width:1100px)";
export const telaGrande = () => !!globalThis.matchMedia?.(TELA_GRANDE).matches;
// camisa nas cores do clube (corpo na cor 1, mangas e gola na cor 2): faz as vezes de escudo
export const CAM = "M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z";
// camisa de goleiro: cor do motor (consultas), mangas e faixa no peito num tom mais escuro e a gola na cor principal do time
export {GOL_CORES, corLab, distCor, corGoleiro, escurecer};
export const camisaGoleiro = (s, cls = "sw") => { const k = corGoleiro(s), e = escurecer(k, .72), c = CLUBES[s]; return `<svg class="${cls} gk" viewBox="0 0 24 24" aria-hidden="true"><path d="${CAM}" fill="${k}"/><path d="M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z" fill="${e}"/><path d="M6.7 12h10.6v2.2H6.7Z" fill="${e}"/><path d="M8.6 2.5Q12 4.7 15.4 2.5" fill="none" stroke="${c.c1}" stroke-width="1.6"/><path class="o" d="${CAM}"/></svg>`; };
// camisa 1 com o desenho do clube (UNIFORMES da base: listras, faixa diagonal ou faixas no peito), recortado no formato
// da camisa; sem desenho, a camisa lisa (corpo na cor 1, mangas e gola na cor 2)
const MANGAS = "M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z", GOLA = "M8.6 2.5Q12 4.7 15.4 2.5";
let nRecorte = 0;
export const camisa = (s, cls = "sw", k) => {
  // k: a camisa da partida (uniformesDoJogo); a camisa 2 é lisa, nas cores dela
  const c = k && !k.um ? {c1: k.corpo, c2: k.mangas} : CLUBES[s] || {c1: "#9aa3ad", c2: "#6b737c"}, d = k && !k.um ? null : desenhoCamisa(s);
  if (!d) return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${CAM}" fill="${c.c1}"/><path d="${MANGAS}" fill="${c.c2}"/><path d="${GOLA}" fill="none" stroke="${c.c2}" stroke-width="1.6"/><path class="o" d="${CAM}"/></svg>`;
  const id = "rc" + (++nRecorte);
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${id}"><path d="${CAM}"/></clipPath></defs><g clip-path="url(#${id})">` +
    (d.fundo ? `<rect width="24" height="24" fill="${d.fundo}"/>` : "") + d.pecas.map(p => `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${p.cor}"/>`).join("") +
    (d.faixa ? `<path d="${d.faixa.d}" stroke="${d.faixa.cor}" stroke-width="${d.faixa.larg}"/>` : "") + (d.mangas ? `<path d="${MANGAS}" fill="${d.mangas}"/>` : "") +
    `</g><path d="${GOLA}" fill="none" stroke="${d.gola}" stroke-width="1.6"/><path class="o" d="${CAM}"/></svg>`;
};
export const sw = s => camisa(s);
// a camisa do time s na partida h × a (o visitante com a camisa 2 quando as camisas 1 se confundem, como no replay)
export const kitNoJogo = (h, a, s) => { const u = uniformesDoJogo(h, a); return s === a && s !== h ? u.a : u.h; };
export const swJogo = (h, a, s, cls = "sw") => camisa(s, cls, kitNoJogo(h, a, s));
// no cabeçalho, antes da escolha do clube: o símbolo da marca (NOMES.jogo.simbolo) ou a bola
export const BOLA = JOGO.simbolo ? `<svg class="camisa" viewBox="${JOGO.simbolo.vb}" aria-hidden="true">${JOGO.simbolo.svg}</svg>` : `<svg class="camisa" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#16301f" stroke-width="1.2"/><path d="M12 7.2l4.57 3.32-1.75 5.36H9.18l-1.75-5.36Z" fill="#16301f"/><path d="M12 7.2V2.2M16.57 10.52l4.7-1.6M14.82 15.88l2.9 4M9.18 15.88l-2.9 4M7.43 10.52l-4.7-1.6" stroke="#16301f" stroke-width="1.2"/></svg>`;
// selo de força: cor por faixa (até 54, 55–64, 65–74, 75–84 e 85 ou mais)
export {nivel};
export const selo = f => `<b class="nv ${nivel(f)}">${f}</b>`;
export {pct, pct100, SETORES};
// mínimo da escalação (o mesmo de dentro do jogo): 1 goleiro, 3 defensores e 2 meio-campistas
// (as regras ficam no motor, em comandos: aqui, com o jogo aberto)
export {NOMES_POS, qtd};
export const faltaTxt = ids => faltaTxtDe(G, ids);
export const faltamQtd = ids => faltamQtdDe(G, ids);
export const formacaoDe = ids => formacaoDeDe(G, ids);
export {forcaXI} from "@jogo/motor/painel";  // força do clube na escolha de clube
