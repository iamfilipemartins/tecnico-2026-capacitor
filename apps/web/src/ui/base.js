// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {camisaDeGoleiro, camisaNoJogo} from "@jogo/motor/camisa";
import {camisaSVG} from "./camisa.js";
import {G} from "../estado.js";
import {JOGO} from "../marca.js";
import {NOMES_POS, faltaTxt as faltaTxtDe, faltamQtd as faltamQtdDe, qtd} from "@jogo/motor/comandos";
import {SETORES, compProx as compProxDe, corGoleiro, uniformesDoJogo, formacaoDe as formacaoDeDe, nivel, pct, pct100} from "@jogo/motor/consultas";

// ---------- estado da página ----------
export const compProx = () => compProxDe(G);
export function $(id) { return document.getElementById(id); }
// tela grande (computador): o mesmo limite de 09-telas-grandes.css
export const TELA_GRANDE = "(min-width:1100px)";
export const telaGrande = () => !!globalThis.matchMedia?.(TELA_GRANDE).matches;
// a camisa do clube, que faz as vezes de escudo: a 1, com o desenho dele, ou a da partida (k, de uniformesDoJogo). As pequenas, das
// listas, vão sem os detalhes; com o número, ela aparece de costas (op)
export const camisa = (s, cls = "sw", k, op) => camisaSVG(camisaNoJogo(s, k), cls, {detalhes: cls !== "sw", ...op});
export const camisaGoleiro = (s, cls = "sw", op) => camisaSVG(camisaDeGoleiro(corGoleiro(s)), cls + " gk", {detalhes: cls !== "sw", ...op});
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
