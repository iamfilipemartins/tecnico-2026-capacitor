// Os lances do replay: tudo na proporção de um campo de verdade; o drible e o chute que a frase cita são os que aparecem; quem
// dribla não quase para, o marcador está perto e ninguém atravessa ninguém; e quem está sem a bola acompanha a jogada.
import {describe, expect, test} from "vitest";
import {CAMPO, GRAVIDADE, METRO, frasesComJogada, montarCena, quadroEm} from "@jogo/motor/replay";
import {MEDIDAS_CAMPO} from "../src/campo.ts";
import {MEDIDAS, vooDa} from "../src/cena.ts";
import {prepararElenco} from "../src/elenco.ts";

const E = MEDIDAS.corpo, todas = [3, 1117].flatMap(sd => frasesComJogada().map((f, i) => { const r = montarCena(f.jogada, i + sd, true); return {f, r, nome: `${f.jogada} (${i + sd})`, el: prepararElenco(r, E, vooDa(r), []), quem: k => r.atores.findIndex(a => a.k === k)}; }));

test("o gol, a bola, os corpos e a gravidade estão na mesma escala, no replay e no campinho", () => {
  expect((CAMPO.gol[1] - CAMPO.gol[0]) * METRO).toBeCloseTo(7.32, 1); expect(MEDIDAS.trave * METRO).toBeCloseTo(2.44, 2); expect(MEDIDAS.corpo * METRO).toBeCloseTo(1, 3); expect(MEDIDAS.fundo * METRO).toBeCloseTo(2, 2); expect(GRAVIDADE * METRO).toBeCloseTo(9.81, 1);
  const {corpo, gol, trave} = MEDIDAS_CAMPO; expect(gol / corpo).toBeCloseTo(7.32, 1); expect(trave / corpo).toBeCloseTo(2.44, 1);
});
describe("a frase manda", () => {
  const DRIBLES = [[/pedala/i, "pedalada"], [/elástico/i, "elastico"], [/caneta/i, "caneta"], [/chapéu/i, "chapeu"], [/corte seco/i, "corte"], [/\bgira\b/i, "giro"], [/dribla o goleiro|passa pelo goleiro|deixa o goleiro/i, "goleiro"]];
  const CHUTES = [[/carrinho/i, u => u.el.atores[u.quem("a")].quedas.some(q => q.tipo === "carrinho")], [/voleio/i, u => u.el.toques.some(q => q.jeito === "voleio")], [/peixinho/i, u => u.el.atores[u.quem("a")].quedas.some(q => q.tipo === "peixe")], [/cavadinha/i, u => u.el.toques.some(q => q.jeito === "cava")]];
  test.each(DRIBLES.map(([re, tipo]) => [tipo, re]))("%s", (tipo, re) => { const l = todas.filter(u => re.test(u.f.frase)); expect(l.length).toBeGreaterThan(0); for (const u of l) expect((u.r.dribles ?? []).map(d => d.tipo), `${u.nome} ${u.f.frase}`).toContain(tipo); });
  test("deixa o marcador no chão", () => { const l = todas.filter(u => /deixa .*no chão/i.test(u.f.frase)); expect(l.length).toBeGreaterThan(0); for (const u of l) { const d = (u.r.dribles ?? []).find(d => d.cai); expect(d, u.f.frase).toBeTruthy(); expect(u.el.atores[u.quem(d.de)].quedas.some(q => q.tipo === "caido"), u.nome).toBe(true); } });
  test("carrinho, voleio, peixinho e cavadinha", () => { for (const [re, tem] of CHUTES) { const l = todas.filter(u => re.test(u.f.frase)); expect(l.length, String(re)).toBeGreaterThan(0); for (const u of l) expect(tem(u), `${u.nome} ${u.f.frase}`).toBe(true); } });
});
test("na cabeçada em cruzamento, o marcador disputa a bola: chega junto e sobe com quem marca", () => {
  const l = todas.filter(u => /^cruz:.*x:cab/.test(u.r.jogada) && !/sozinho/.test(u.r.jogada)), ruim = []; expect(l.length).toBeGreaterThan(20);
  for (const {r, el, quem, nome} of l) { const q = el.toques.findLast(q => q.tipo === "cabeca" && q.i === quem("a")), junto = el.atores.some((o, i) => r.atores[i].papel === "d" && o.toques.some(t => t.tipo === "cabeca" && !t.contato && Math.abs(t.s - q.s) < 0.1)); if (!junto) ruim.push(nome); }
  expect(ruim).toEqual([]);
});
test("quem dribla não quase para, e o marcador está perto, reage e não é atravessado", () => {
  const ruim = [], tipos = new Set();
  for (const {r, el, quem, nome} of todas) for (const d of r.dribles ?? []) {
    const a = el.atores[quem(d.k)], m = el.atores[quem(d.de)], n = el.n, S = el.dura, k0 = Math.round(d.t * n), entre = k => Math.hypot(a.x[k] - m.x[k], a.z[k] - m.z[k]) / E, vel = k => Math.hypot(a.x[k + 1] - a.x[k - 1], a.z[k + 1] - a.z[k - 1]) / 2 / S * n / E; let v = 9, perto = 9; tipos.add(d.tipo);
    for (let k = Math.max(1, Math.round((d.ini - 0.6 / S) * n)); k < Math.min(n - 1, k0 + 60); k++) { perto = Math.min(perto, entre(k)); if (k < k0 + 30) v = Math.min(v, vel(k)); }
    if (perto < 0.6) ruim.push(`${nome} ${d.tipo}: a ${perto.toFixed(2)} m do marcador`);
    if (v < 1.5 && d.tipo !== "corte" && d.tipo !== "giro") ruim.push(`${nome} ${d.tipo}: a ${v.toFixed(2)} m/s`);
    if (d.tipo !== "goleiro" && d.tipo !== "chapeu" && entre(k0) > 2) ruim.push(`${nome} ${d.tipo}: marcador a ${entre(k0).toFixed(2)} m na saída`);
    // o marcador não fica plantado: da finta até 0,8 s depois, ele se mexe
    let anda = 0; for (let k = Math.round(d.ini * n); k < Math.min(n - 1, k0 + Math.round(0.8 / S * n)); k++) anda += Math.hypot(m.x[k + 1] - m.x[k], m.z[k + 1] - m.z[k]) / E; if (anda < 0.5) ruim.push(`${nome} ${d.tipo}: o marcador anda ${anda.toFixed(2)} m`);
  }
  expect(ruim).toEqual([]); expect([...tipos].sort()).toEqual(["caneta", "chapeu", "corte", "elastico", "finta", "giro", "goleiro", "pedalada"]);
});
test("quem está sem a bola acompanha a jogada, sem ficar no caminho dela", () => {
  let tudo = 0, parados = 0; const ruim = [], N = 120;
  for (const {r, nome} of todas) {
    if (/^(pen|fal)/.test(r.jogada)) continue;
    const q = Array.from({length: N + 1}, (_, k) => quadroEm(r, k / N * r.tGol));
    r.atores.forEach((a, i) => {
      if (a.papel === "a" || a.papel === "g" || r.barreira?.includes(a.k)) return; tudo++;
      let anda = 0; for (let k = 1; k <= N; k++) anda += Math.hypot(q[k].atores[i][0] - q[k - 1].atores[i][0], q[k].atores[i][1] - q[k - 1].atores[i][1]); if (anda * METRO < 1) parados++;
      // no chute, a bola rasteira não passa por dentro de ninguém
      const chute = Math.max(0, ...r.toques.filter(t => t < r.tGol - 1e-3)); if (!r.fim || r.fim === "gol") for (let k = 1; k < 40; k++) { const s = quadroEm(r, chute + (r.tGol - chute) * k / 40), d = Math.hypot(s.atores[i][0] - s.bola[0], s.atores[i][1] - s.bola[1]) * METRO; if (k > 6 && d < 0.35 && s.bola[2] < 0.35) { ruim.push(`${nome} ${a.k}: a bola passa a ${d.toFixed(2)} m`); break; } }
    });
  }
  expect(ruim).toEqual([]); expect(tudo).toBeGreaterThan(500); expect(parados / tudo).toBeLessThan(0.1);
});
