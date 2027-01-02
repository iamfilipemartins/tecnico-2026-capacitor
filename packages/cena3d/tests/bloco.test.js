// O time junto: quando um lance começa, mesmo depois de um lançamento, a defesa e o meio subiram com a bola, e ninguém ficou com um buraco
// de meio campo atrás dele. E a bola cruza o campo em dois passes, mais do que num lançamento só. Sem a bola, a defesa para na entrada da
// área e o meio fica colado nela; e quem começa um lance não recebe a bola cedo demais, à espera do time.
import {joga} from "./joga.js";
import {beforeAll, expect, test, vi} from "vitest";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
import {esticado, junta, juntaCom} from "../src/estilo.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const l = [], jogo_ = [], semBola = [], passes = [], espera = []; let corre = 0, longas = 0; const pct = (v, p) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))];
/** o time de l em campo: do último ao primeiro, e o maior buraco entre dois vizinhos no comprimento (unidades), sem o goleiro */
const forma = (jogo, l) => { const u = [...jogo.gente.values()].filter(g => g.l === l && g.s !== "G" && g.marca !== "vm").map(g => l === "h" ? g.x : 100 - g.x).sort((a, b) => a - b); return {tam: u.at(-1) - u[0], buraco: Math.max(...u.slice(1).map((x, i) => x - u[i]))}; };
/** o time de l sem a bola, com ela a u do próprio gol: quanto o meio está à frente da defesa, e quantos da defesa estão dentro da área (0 a 1) */
const atras = (jogo, l) => { const A = x => l === "h" ? x : 100 - x, g = [...jogo.gente.values()].filter(g => g.l === l && g.marca !== "vm"), D = g.filter(g => g.s === "D"), m = v => v.reduce((a, b) => a + b, 0) / (v.length || 1); return {u: A(jogo.bola.x), entre: m(g.filter(g => g.s === "M").map(g => A(g.x))) - m(D.map(g => A(g.x))), area: m(D.map(g => A(g.x) < 15.7 && Math.abs(g.z - 32) < 19.2 ? 1 : 0))}; };
beforeAll(async () => {
  let d = null, alta = null, seg = 0, meio = 0, v0 = null, b1 = null, tem = null; await joga(4, {
    deixa(x, i) { d = {i, t: x.jogo.tempo, longa: false}; },
    quadro({jogo, campo, R}, corte) {
      if (corte) { d = alta = v0 = tem = null; return; }
      if (!jogo.noLance && !jogo.caso && !jogo.parada && !d?.i.parada && jogo.dono && jogo.dono.s !== "G" && Math.floor(jogo.tempo * 2) !== meio) { meio = Math.floor(jogo.tempo * 2); semBola.push(atras(jogo, jogo.dono.l === "h" ? "a" : "h")); }
      // de onde a bola sai, e até onde chega, sem contar os chutes e as sobras
      if (jogo.noLance || jogo.caso) v0 = null; else if (jogo.fase === "voo") {
        // (uma rebatida no caminho é outra bola)
        const {x, z} = jogo.bola, vx = x - (b1?.x ?? x), vz = z - (b1?.z ?? z), n = Math.hypot(vx, vz); if (v0 && v0.n > 0.05 && n > 0.05 && (vx * v0.vx + vz * v0.vz) / n / v0.n < 0.8) v0 = null; v0 ??= {x, z, canto: x < 2 || x > 98}; Object.assign(v0, {vx, vz, n});
      } else { if (v0 && !v0.canto && jogo.dono && jogo.fase !== "fora") passes.push(Math.hypot(jogo.bola.x - v0.x, jogo.bola.z - v0.z)); v0 = null; } b1 = {x: jogo.bola.x, z: jogo.bola.z};
      // quem começa o lance, com a bola no pé: quanto espera por ele
      if (d && !d.i.parada && !jogo.caso) { if (jogo.noLance) espera.push(tem?.id === d.i.id ? jogo.tempo - tem.t : 0); else if (jogo.fase === "voo") tem = null; else if (jogo.dono && tem?.id !== jogo.dono.id) tem = {id: jogo.dono.id, t: jogo.tempo}; } const b = jogo.bola, voa = jogo.fase === "voo" && !jogo.noLance && b.y > 1; if (voa) alta ??= {x: b.x, z: b.z}; else if (alta && b.y < 0.6) { const n = Math.hypot(b.x - alta.x, b.z - alta.z); if (d && n > 24) { d.longa = true; if (n > 38) longas++; } alta = null; }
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
  expect(pct(r.map(q => q.s), 0.5), "sem demorar (s)").toBeLessThan(5.6); expect(longas / l.length, "bolas de mais de 40 m").toBeLessThan(0.35);
});
const media = v => v.reduce((a, b) => a + b, 0) / v.length;
test("sem a bola, a defesa não mora na área, e o meio fica colado nela", () => {
  const longe = semBola.filter(q => q.u > 35 && q.u < 50), perto = semBola.filter(q => q.u > 20 && q.u < 35); expect(Math.min(longe.length, perto.length)).toBeGreaterThan(40);
  if (process.env.VER) console.log("entre", pct(longe.map(q => q.entre), 0.5).toFixed(1), pct(longe.map(q => q.entre), 0.9).toFixed(1), "area", media(longe.map(q => q.area)).toFixed(2), media(perto.map(q => q.area)).toFixed(2), "passes", passes.length, Math.max(...passes).toFixed(0), passes.filter(n => n > 36).length, passes.filter(n => n > 26).length, "espera", pct(espera, 0.5).toFixed(2), pct(espera, 0.9).toFixed(2), espera.length);
  expect(pct(longe.map(q => q.entre), 0.5), "da defesa ao meio").toBeLessThan(18); expect(media(longe.map(q => q.area)), "na área, com a bola no meio").toBeLessThan(0.15); expect(media(perto.map(q => q.area)), "na área, com a bola na frente dela").toBeLessThan(0.4);
});
test("ninguém atravessa o campo com um passe só, e quem começa o lance não fica à espera do time", () => {
  expect(passes.length).toBeGreaterThan(80); expect(Math.max(...passes), "o maior passe").toBeLessThan(52); expect(passes.filter(n => n > 36).length / passes.length, "de mais de 38 m").toBeLessThan(0.025); expect(passes.filter(n => n > 26).length / passes.length, "de mais de 27 m").toBeLessThan(0.14);
  expect(pct(espera, 0.5)).toBeLessThan(0.6); expect(espera.filter(s => s > 2).length / espera.length, "esperas de mais de 2 s").toBeLessThan(0.2);
});
test("no resto do jogo também, e ninguém corre mais do que uma pessoa", () => { expect(pct(jogo_.map(q => q.tam), 0.5)).toBeLessThan(34); expect(pct(jogo_.map(q => q.tam), 0.9)).toBeLessThan(42); expect(corre).toBeLessThan(11.5); });
test("os pesos: com a bola, ninguém passa de um tanto à frente da defesa; e quanto mais esticado o time, mais pressa", () => {
  for (let d = 10; d <= 60; d += 10) { expect(juntaCom("A", 99, d) - d).toBeLessThan(36); expect(juntaCom("M", 99, d)).toBeLessThan(juntaCom("A", 99, d)); expect(junta("M", 99, d)).toBeGreaterThan(d); } expect(juntaCom("A", 20, 30)).toBe(20); expect(esticado(28)).toBe(0); expect(esticado(36)).toBeGreaterThan(0.3); expect(esticado(50)).toBe(1);
});
