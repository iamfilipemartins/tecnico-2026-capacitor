// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {G} from "../estado.js";
import {divDe} from "@jogo/motor/engine/temporada";
import {artC} from "@jogo/motor/engine/pretemporada";
import {esc, nomeC} from "@jogo/motor/texto";

// ---------- campanha: posição rodada a rodada e desempenho em casa e fora ----------
export const GC = {W: 340, H: 176, L: 26, R: 10, T: 8, B: 22, n: 20};
export const gcX = i => GC.L + (GC.W - GC.L - GC.R) * i / 37, gcY = p => GC.T + (GC.H - GC.T - GC.B) * (p - 1) / (GC.n - 1);
export function campanhaHTML() {
  const pos = G.posH || [], d = divDe(G, G.clube);
  if (!pos.some(p => p != null)) return "";
  const faixa = (a, b, cls, rot) => `<rect class="${cls}" x="${GC.L}" y="${gcY(a) - 4}" width="${GC.W - GC.L - GC.R}" height="${gcY(b) - gcY(a) + 8}"/><text class="zt" x="${GC.W - GC.R - 3}" y="${(gcY(a) + gcY(b)) / 2 + 4}" text-anchor="end">${rot}</text>`;
  const zonas = d === "A" ? faixa(1, 4, "zb", "G4") + faixa(17, 20, "zr", "Z4") : faixa(1, 2, "zb", "acesso") + faixa(3, 6, "zc", "playoff") + faixa(17, 20, "zr", "Z4");
  const grade = [1, 5, 10, 15, 20].map(p => `<line class="gl" x1="${GC.L}" x2="${GC.W - GC.R}" y1="${gcY(p)}" y2="${gcY(p)}"/><text class="gy" x="${GC.L - 6}" y="${gcY(p) + 4}" text-anchor="end">${p}º</text>`).join("");
  const eixoX = [1, 10, 19, 28, 38].map(r => `<text class="gx" x="${gcX(r - 1)}" y="${GC.H - 5}" text-anchor="middle">${r}</text>`).join("");
  const linha = pos.map((p, i) => p == null ? "" : `${i && pos[i - 1] != null ? "L" : "M"}${gcX(i).toFixed(1)},${gcY(p).toFixed(1)}`).join(""), u = pos.length - 1;
  const svg = `<svg viewBox="0 0 ${GC.W} ${GC.H}" role="img" aria-label="Posição do ${esc(nomeC(G.clube))} rodada a rodada: agora em ${pos[u]}º"><g>${zonas}</g>${grade}${eixoX}<path class="gp" d="${linha}"/><circle class="gu" cx="${gcX(u)}" cy="${gcY(pos[u])}" r="4.5"/><circle class="gh" r="5" cx="-20" cy="-20"/></svg>`;
  const lin = (rot, c) => { const j = c.length, v = c.filter(x => x.r === "V").length, e = c.filter(x => x.r === "E").length, gp = c.reduce((t, x) => t + x.gp, 0), gc = c.reduce((t, x) => t + x.gc, 0), pts = 3 * v + e;
    return `<tr${rot === "Total" ? ' class="tot"' : ""}><td>${rot}</td><td>${j}</td><td>${v}</td><td>${e}</td><td>${j - v - e}</td><td>${gp}</td><td>${gc}</td><td>${pts}</td><td>${j ? Math.round(100 * pts / (3 * j)) : 0}%</td></tr>`; };
  const camp = G.camp.slice(0, 38).filter(c => c.r);
  return `<section class="pn sec gcamp"><h2>Campanha</h2>${svg}<p class="gtip" aria-live="polite">${gcTexto(u)}</p>` +
    `<table class="cf"><thead><tr><th></th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>Pts</th><th>Aprov.</th></tr></thead><tbody>${lin("Casa", camp.filter(c => c.casa))}${lin("Fora", camp.filter(c => !c.casa))}${lin("Total", camp)}</tbody></table></section>`;
}
export function gcTexto(i) {
  const p = G.posH?.[i], c = G.camp[i]; if (p == null) return "";
  return `<b>${i + 1}ª rodada: ${p}º lugar</b>${c?.r ? ` · ${c.r === "V" ? "vitória" : c.r === "E" ? "empate" : "derrota"} por ${c.gp}×${c.gc} contra ${esc(artC(c.adv))}, ${c.casa ? "em casa" : "fora"}` : ""}`;
}
// toque ou passar o dedo no gráfico: mostra a rodada
export function gcMostrar(svg, e) {
  const pos = G.posH || []; if (!pos.length) return;
  const r = svg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width * GC.W, i = Math.max(0, Math.min(pos.length - 1, Math.round((fx - GC.L) / (GC.W - GC.L - GC.R) * 37)));
  if (pos[i] == null) return;
  const h = svg.querySelector(".gh"); h.setAttribute("cx", gcX(i)); h.setAttribute("cy", gcY(pos[i]));
  svg.parentNode.querySelector(".gtip").innerHTML = gcTexto(i);
}
