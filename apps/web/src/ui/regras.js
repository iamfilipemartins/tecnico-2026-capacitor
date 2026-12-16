// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {JOGO} from "../marca.js";
import {REGRAS} from "@jogo/motor/regras";
import {G} from "../estado.js";
import {esc} from "@jogo/motor/texto";
import {meuJogo as meuJogoDe} from "@jogo/motor/consultas";

export {REGRAS};
export const regrasHTML = () => `<div class="regras">${JOGO.intro ? `<p>${esc(JOGO.intro)}</p>` : ""}${REGRAS.map(([t, itens]) => `<section class="regra"><h3>${esc(t)}</h3><ul>${itens.map(i => `<li>${esc(i)}</li>`).join("")}</ul></section>`).join("")}</div>`;
export const meuJogo = () => meuJogoDe(G);
