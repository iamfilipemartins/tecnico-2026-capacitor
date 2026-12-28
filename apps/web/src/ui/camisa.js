// A camisa na tela: põe em SVG as formas que vêm do motor (@jogo/motor/camisa), as mesmas do app
import {SILHUETA, formasDaCamisa} from "@jogo/motor/camisa";

const formas = (c, op) => formasDaCamisa(c, op).map(f => f.traco ? `<path d="${f.d}" fill="none" stroke="${f.cor}" stroke-width="${f.traco}" stroke-linejoin="round"/>` : `<path d="${f.d}" fill="${f.cor}"/>`).join("");
/** o recorte no formato da camisa, para pôr uma vez nos defs de um desenho com muitas (camisaEm) */
export const recorte = id => `<clipPath id="${id}"><path d="${SILHUETA}"/></clipPath>`;
let n = 0;
/** uma camisa sozinha. op: o número (a camisa fica de costas) e os detalhes da camisa grande */
export function camisaSVG(c, cls, op) {
  const id = "rc" + (++n);
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><defs>${recorte(id)}</defs><g clip-path="url(#${id})">${formas(c, op)}</g><path class="o" d="${SILHUETA}"/></svg>`;
}
/** a camisa de um jogador no campo visto de cima, com o meio dela em (0, 0), dentro de outro SVG */
export const camisaEm = (c, numero, id) => `<svg x="-3.7" y="-4" width="7.4" height="7.4" viewBox="0 0 24 24"><g clip-path="url(#${id})">${formas(c, {numero})}</g><path d="${SILHUETA}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width=".9" stroke-linejoin="round"/></svg>`;
