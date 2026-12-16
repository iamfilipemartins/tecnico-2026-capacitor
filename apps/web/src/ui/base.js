// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {G} from "../estado.js";
import {CLUBES} from "@jogo/motor/data/base";
import {MINIMO} from "@jogo/motor/engine/partida";
import {divDe, envolvidoPlayoff} from "@jogo/motor/engine/temporada";
import {agendaClube} from "./calendario.js";

// ---------- estado da página ----------
// competição do próximo jogo do seu time: Copa, playoff (Série B) ou o campeonato da sua divisão
export function compProx() {
  const d = divDe(G, G.clube);
  if (G.fase === "playoff") return envolvidoPlayoff(G) ? "B" : d;
  if (G.fase !== "liga" && G.fase !== "final") return d;
  const x = agendaClube().find(x => !x.res && !x.futuro && !x.passado);
  return x?.tipo === "copa" ? "C" : d;
}
export function $(id) { return document.getElementById(id); }
// camisa nas cores do clube (corpo na cor 1, mangas e gola na cor 2): faz as vezes de escudo
export const CAM = "M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z";
// camisa de goleiro: amarela, vermelha ou verde, a que mais se distingue das duas cores do time (distância de cor no espaço Lab);
// mangas e faixa no peito num tom mais escuro e a gola na cor principal do time
export const GOL_CORES = ["#f2c200", "#d32f2f", "#1f9d55"];
export function corLab(h) {
  const n = parseInt((h || "#000000").slice(1), 16), [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const distCor = (a, b) => { const p = corLab(a), q = corLab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
export const corGoleiro = s => { const c = CLUBES[s]; return GOL_CORES.map(k => [k, Math.min(distCor(k, c.c1), distCor(k, c.c2))]).sort((x, y) => y[1] - x[1])[0][0]; };
export const escurecer = (h, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
export const camisaGoleiro = (s, cls = "sw") => { const k = corGoleiro(s), e = escurecer(k, .72), c = CLUBES[s]; return `<svg class="${cls} gk" viewBox="0 0 24 24" aria-hidden="true"><path d="${CAM}" fill="${k}"/><path d="M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z" fill="${e}"/><path d="M6.7 12h10.6v2.2H6.7Z" fill="${e}"/><path d="M8.6 2.5Q12 4.7 15.4 2.5" fill="none" stroke="${c.c1}" stroke-width="1.6"/><path class="o" d="${CAM}"/></svg>`; };
export const camisa = (s, cls = "sw") => { const c = CLUBES[s] || {c1: "#9aa3ad", c2: "#6b737c"}; return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${CAM}" fill="${c.c1}"/><path d="M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z" fill="${c.c2}"/><path d="M8.6 2.5Q12 4.7 15.4 2.5" fill="none" stroke="${c.c2}" stroke-width="1.6"/><path class="o" d="${CAM}"/></svg>`; };
export const sw = s => camisa(s);
export const BOLA = `<svg class="camisa" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#16301f" stroke-width="1.2"/><path d="M12 7.2l4.57 3.32-1.75 5.36H9.18l-1.75-5.36Z" fill="#16301f"/><path d="M12 7.2V2.2M16.57 10.52l4.7-1.6M14.82 15.88l2.9 4M9.18 15.88l-2.9 4M7.43 10.52l-4.7-1.6" stroke="#16301f" stroke-width="1.2"/></svg>`;
// selo de força: cor por faixa (até 54, 55–64, 65–74, 75–84 e 85 ou mais)
export const nivel = f => f >= 85 ? "n5" : f >= 75 ? "n4" : f >= 65 ? "n3" : f >= 55 ? "n2" : "n1";
export const selo = f => `<b class="nv ${nivel(f)}">${f}</b>`;
export const pct = x => Math.round(x * 100) + "%";
// três chances em porcentagens inteiras que somam 100: arredonda para baixo e dá os pontos que faltam aos maiores restos
export const pct100 = xs => { const t = xs.reduce((a, b) => a + b, 0) || 1, r = xs.map(x => x / t * 100), b = r.map(Math.floor); let f = 100 - b.reduce((a, c) => a + c, 0);
  r.map((x, i) => [x - b[i], i]).sort((a, c) => c[0] - a[0]).forEach(([, i]) => { if (f > 0) { b[i]++; f--; } }); return b; };
export const SETORES = [["G", "Goleiros"], ["D", "Defensores"], ["M", "Meio-campo"], ["A", "Atacantes"]];
// mínimo da escalação (o mesmo de dentro do jogo): 1 goleiro, 3 defensores e 2 meio-campistas
export const NOMES_POS = {G: ["goleiro", "goleiros"], D: ["defensor", "defensores"], M: ["meio-campista", "meio-campistas"], A: ["atacante", "atacantes"]};
export const qtd = (n, s) => `${n} ${NOMES_POS[s][n === 1 ? 0 : 1]}`;
export function faltaTxt(ids) {
  const c = {G: 0, D: 0, M: 0, A: 0}; ids.forEach(i => c[G.P[i].s]++);
  const f = ["G", "D", "M"].filter(s => c[s] < MINIMO[s]).map(s => qtd(MINIMO[s] - c[s], s));
  return f.length > 1 ? f.slice(0, -1).join(", ") + " e " + f.at(-1) : f[0] || "";
}
export const faltamQtd = ids => { const c = {G: 0, D: 0, M: 0, A: 0}; ids.forEach(i => c[G.P[i].s]++); return ["G", "D", "M"].reduce((t, s) => t + Math.max(0, MINIMO[s] - c[s]), 0); };
export function formacaoDe(ids) { const c = {G: 0, D: 0, M: 0, A: 0}; ids.forEach(id => c[G.P[id].s]++); return `${c.D}-${c.M}-${c.A}` + (c.G !== 1 ? ` (${c.G} goleiro${c.G === 1 ? "" : "s"})` : ""); }
export function forcaXI(base, s) { const el = base.filter(p => p.c === s).sort((a, b) => b.f - a.f), q = {G: 1, D: 4, M: 4, A: 2}, xi = []; for (const p of el) if (q[p.s] > 0) { xi.push(p.f); q[p.s]--; } return xi.length ? Math.round(xi.reduce((a, b) => a + b, 0) / xi.length) : 0; }
