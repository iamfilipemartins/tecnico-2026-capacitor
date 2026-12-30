// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
// O narrador na tela: o card do jogo ao vivo e os eventos do jogo no fim da rodada. Os textos e o registro do que foi narrado
// (P.narr) vêm do motor (@jogo/motor/narrador); aqui fica só o HTML.
import {$} from "./base.js";
import {corNarrada} from "@jogo/motor/consultas";
import {esc, txt} from "@jogo/motor/texto";

// o card (no jogo ao vivo e em cada linha dos eventos do jogo): minuto ao lado do título e ícone ao lado da 1ª linha do texto
export const narraHTML = n => `<b class="mn">${n.min}</b>${n.kick ? `<small class="kk">${esc(n.kick)}</small>` : ""}<strong>${n.tit}</strong><span class="ic" aria-hidden="true">${n.ic}</span><p>${n.txt}</p>`;
// a cor do card é a da camisa do time naquela partida (j: o jogo, com h e a): corNarrada, do motor
export const narraCor = (n, j) => { const c = corNarrada(n.c1, n.kick, j?.h, j?.a); return `--tc:${c || "var(--pitch)"};--tt:${c ? txt(c) : "#fff"}`; };
// o card no alto do jogo ao vivo: n é o comentário do motor (cartaoNarrador); null esconde o card
export function narrarVivo(n, P) {
  const el = $("narra"); if (!el) return;
  if (!n) { el.hidden = true; el.dataset.k = ""; return; }
  if (el.dataset.k === n.k) return;  // mesmo lance: não refaz (a animação só roda quando muda)
  const antes = el.hidden || !el.dataset.k ? 0 : el.offsetHeight; el.dataset.k = n.k; el.hidden = false; el.className = `narra ${n.cls}`; el.style.cssText = narraCor(n, P);
  el.innerHTML = narraHTML(n);
  // um comentário mais comprido (ou mais curto) muda o que está embaixo de lugar: o placar e o campinho deslizam até lá, em vez de pular
  const d = antes && antes - el.offsetHeight; if (!d || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  for (let s = el.nextElementSibling; s; s = s.nextElementSibling) if (!s.classList.contains("barra")) s.animate?.([{transform: `translateY(${d}px)`}, {transform: "none"}], {duration: 320, easing: "cubic-bezier(.3,0,.2,1)"});
}
// eventos do jogo no fim da rodada: tudo o que o narrador comentou, em ordem, num accordion fechado
export function eventosNarrados(j) {
  if (!j.narr || !j.narr.length) return "";
  const li = r => { const [min, cls, ic, c1, kick, tit, txt] = r, n = {min, cls, ic, c1, kick, tit, txt}; return `<li class="narra ${cls}" style="${narraCor(n, j)}">${narraHTML(n)}</li>`; };
  return `<details class="nlog"><summary><span>Eventos do jogo</span><small>${j.narr.length}</small></summary><ol>${j.narr.map(li).join("")}</ol></details>`;
}
