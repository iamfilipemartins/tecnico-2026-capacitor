// O time junto: quando um lance começa, mesmo depois de um lançamento, a defesa e o meio subiram com a bola, e ninguém ficou com um buraco
// de meio campo atrás dele. E a bola cruza o campo em dois passes, mais do que num lançamento só.
import {joga} from "./joga.js";
import {beforeAll, expect, test, vi} from "vitest";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
import {esticado, junta, juntaCom} from "../src/estilo.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const l = [], jogo_ = []; let corre = 0, longas = 0; const pct = (v, p) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))];
/** o time de l em campo: do último ao primeiro, e o maior buraco entre dois vizinhos no comprimento (unidades), sem o goleiro */
const forma = (jogo, l) => { const u = [...jogo.gente.values()].filter(g => g.l === l && g.s !== "G" && g.marca !== "vm").map(g => l === "h" ? g.x : 100 - g.x).sort((a, b) => a - b); return {tam: u.at(-1) - u[0], buraco: Math.max(...u.slice(1).map((x, i) => x - u[i]))}; };
beforeAll(async () => {
  let d = null, alta = null, seg = 0; await joga(4, {
    deixa(x, i) { d = {i, t: x.jogo.tempo, longa: false}; },
    quadro({jogo, campo, R}, corte) {
      if (corte) { d = alta = null; return; } const b = jogo.bola, voa = jogo.fase === "voo" && !jogo.noLance && b.y > 1; if (voa) alta ??= {x: b.x, z: b.z}; else if (alta && b.y < 0.6) { const n = Math.hypot(b.x - alta.x, b.z - alta.z); if (d && n > 24) { d.longa = true; if (n > 38) longas++; } alta = null; }
      if (d && jogo.noLance) { l.push({...forma(jogo, d.i.l), longa: d.longa, parada: d.i.parada, s: (jogo.tempo - d.t) / R}); d = null; }
      if (!jogo.deixa && !jogo.noLance && jogo.dono && Math.floor(jogo.tempo) !== seg) { seg = Math.floor(jogo.tempo); jogo_.push(forma(jogo, jogo.dono.l)); }
      // quem aparece na tela não corre mais do que uma pessoa
      for (const g of jogo.gente.values()) if (campo.corpo(g.id)?.raiz.visible && Math.hypot(g.x - b.x, g.z - b.z) < 14) corre = Math.max(corre, Math.hypot(g.vx, g.vz) / M.corpo);
    }});
}, 90000);
if (process.env.VER) test("números", () => console.log(l.map(q => `${q.parada ?? "-"}${q.longa ? "L" : ""} ${q.tam.toFixed(0)}/${q.buraco.toFixed(0)} ${q.s.toFixed(1)}s`).join(" | "), "no jogo", pct(jogo_.map(q => q.tam), 0.5).toFixed(1), pct(jogo_.map(q => q.tam), 0.9).toFixed(1), "corre", corre.toFixed(1), "longas", longas));

test("quando o lance começa, o time está junto", () => {
  // (no escanteio e na falta perto da área, dois ou três ficam lá atrás de propósito)
  const r = l.filter(q => q.parada == null); expect(r.length).toBeGreaterThan(8); expect(pct(r.map(q => q.tam), 0.5)).toBeLessThan(37); expect(pct(r.map(q => q.tam), 0.8)).toBeLessThan(47); expect(pct(r.map(q => q.buraco), 0.5)).toBeLessThan(14); expect(pct(r.map(q => q.buraco), 0.8)).toBeLessThan(21);
  expect(pct(r.map(q => q.s), 0.5), "sem demorar (s)").toBeLessThan(4.7); expect(longas / l.length, "bolas de mais de 40 m").toBeLessThan(0.35);
});
test("no resto do jogo também, e ninguém corre mais do que uma pessoa", () => { expect(pct(jogo_.map(q => q.tam), 0.5)).toBeLessThan(34); expect(pct(jogo_.map(q => q.tam), 0.9)).toBeLessThan(42); expect(corre).toBeLessThan(11.5); });
test("os pesos: com a bola, ninguém passa de um tanto à frente da defesa; e quanto mais esticado o time, mais pressa", () => {
  for (let d = 10; d <= 60; d += 10) { expect(juntaCom("A", 99, d) - d).toBeLessThan(36); expect(juntaCom("M", 99, d)).toBeLessThan(juntaCom("A", 99, d)); expect(junta("M", 99, d)).toBeGreaterThan(d); } expect(juntaCom("A", 20, 30)).toBe(20); expect(esticado(28)).toBe(0); expect(esticado(36)).toBeGreaterThan(0.3); expect(esticado(50)).toBe(1);
});
