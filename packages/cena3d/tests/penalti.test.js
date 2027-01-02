// O pênalti no campinho (src/penalti.ts): a falta dentro da área, com queda e apito; todos saem da área e da meia-lua; o batedor põe a bola na
// marca; o goleiro espera em cima da linha; e só depois da batida os outros entram, atrás da sobra.
import {aSorte} from "./sorte.js";  // a sorte que se repete, antes do motor
import {Vector3} from "three";
import {beforeAll, expect, test, vi} from "vitest";
import {CAMPINHO, lugaresNoPenalti} from "@jogo/motor/campo";
import {MOT} from "@jogo/motor/engine/nucleo";
import {MEDIDAS_CAMPO as M, criarCampo} from "../src/campo.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";
import {HORA, falta, naAreaOuMeiaLua} from "../src/penalti.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const {larg: W, alt: H, marca, area} = CAMPINHO, MEIO = H / 2, DT = 1000 / 60, v = new Vector3(), l = [], saltos = []; let A, R, corre = 0;
beforeAll(async () => {
  A = await import("@jogo/motor/aovivo"); R = A.ritmoDoCampo({}); const C = await import("@jogo/motor/comandos"), {quadrosDaCena} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {BASE, setG} = await import("@jogo/motor/estado");
  // muitos pênaltis, e poucos gols de outro jeito
  const era0 = {...MOT}; Object.assign(MOT, {pen: 3, golJogo: 0.1, chance: 0.1}); aSorte(+(process.env.SEMENTE ?? 7)); const G = C.novaCarreira(BASE, "TEM", false), vv = Object.assign(A.novoAoVivo(), {chances: true, deixas: true, encena: () => true}); setG(G); G.rep = C.REPLAY_CHANCES;
  for (let jogos = 0; jogos < 2;) {
    if (C.proximoPasso(G) !== "jogo") continue; if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; }
    jogos++; A.iniciarAoVivo(vv); const P = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, P, {proporcao: 1.5, sombra: 64, numero: () => 9})), {jogo} = campo; vv.onde = () => new Map([...jogo.gente.values()].map(g => [g.id, [g.x, g.z]]));
    let t = 0, prox = 0, era = null, voltas = 0, vista = "", foi = null, levou = null, p = null, pulou = false; const antes = new Map();
    while (G.partida && (G.partida.min < 90 || A.festa(vv, t))) {
      if (++voltas > 40000) throw new Error("preso"); t += DT; if (t >= prox) { prox = t + A.msPorMinuto(G); A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } if (!G.partida) break; }
      if (A.cenaNaTela(vv, t)) A.pularFesta(vv, t); const d = A.deixa(vv, t), c = vv.gol?.campo, na = (d && c) || A.encenando(vv, t) || null, m = G.partida.min, T = A.partidaNaTela(G, vv, t), acabou = !na && foi ? foi : null, chave = `${m}|${T.ev.length}`; foi = na ? {chance: !!vv.gol.chance} : null;
      if (era == null || (!na && (acabou || chave !== vista))) for (const {q, corte} of quadrosDaCena(G, T, m, era, !!acabou && !acabou.chance, !!acabou && acabou.chance)) { campo.jogada(q, corte || era == null); if (corte) antes.clear(); era = q.lance; } vista = chave;
      if (d && c && levou !== d) { levou = d; campo.levaAte(d.inicio, d.dur / 1000 * R, c.rot, c.escreve); p = d.inicio.parada === "pen" ? {i: d.inicio, rot: c.rot, t0: jogo.tempo, sons: [], fora: 0, quadros: 0, dur: d.dur, max: d.max, alto: 0} : null; if (p) l.push(p); pulou = false; }
      campo.passo(R / 60); const sons = campo.ouvir(), x = campo.lance; if (na && x?.s != null && x.rot !== c.rot) A.mudaJogada(G, vv, x.rot); if (na && x && !x.acabou) A.acertarLance(vv, c, x.s == null ? null : x.s * 1000 / R, t); if (!p) { antes.clear(); continue; }
      // o que se vê: ninguém salta
      campo.camera.updateMatrixWorld(); for (const g of jogo.gente.values()) { const r = campo.corpo(g.id)?.raiz, a = antes.get(g.id), ve = !!r?.visible && (v.copy(r.position).project(campo.camera), Math.abs(v.x) < 1 && Math.abs(v.y) < 1), X = ve ? r.position.x : g.x, Z = ve ? r.position.z : g.z; if (a?.ve && ve && !p.pulou) { const s = Math.hypot(X - a.X, Z - a.Z), w = s / (R / 60 * jogo.pressa) / M.corpo; if (s > 0.42 && w > 14) saltos.push([p.rot.jogada, g.s, w]); else if (g.s !== "G") corre = Math.max(corre, w); } antes.set(g.id, {X, Z, ve}); }
      const P2 = jogo.penalti, L = jogo.noLance, tk = p.rot.toques[0] * p.rot.dur / 1000, aoGol = (X, l) => l === "h" ? W - X : X;
      if (P2 && P2.t > 0 && p.falta == null) { p.falta = P2.t; p.onde = [aoGol(jogo.bola.x, P2.l), jogo.bola.z - MEIO]; p.caiu = P2.caiu; p.fez = P2.fez; p.bate = P2.bate; p.caido = P2.caiu?.queda?.tipo; p.apito = sons.some(s => s.tipo === "falta"); }
      // a cada três, um toque logo depois da falta: vai direto à batida
      if (l.length % 3 === 0 && p.falta != null && !pulou && !L && jogo.tempo - p.falta > 2) { pulou = p.pulou = true; expect(A.pularEtapa(vv, t)).toBe("lance"); campo.encena(p.rot); continue; }
      if (P2 && !L) { if (P2.reclamam) p.reclamam = P2.reclamam.length; if (P2.maos != null && P2.pos == null) p.alto = Math.max(p.alto, jogo.bola.y); if (P2.pos != null && p.pos == null) p.pos = jogo.tempo - P2.t; p.aviso ??= campo.jogo.deixa?.aviso ? jogo.tempo - p.t0 : undefined; }
      if (P2 && !L && jogo.tempo - P2.t > HORA.pronto) p.espera = falta(P2, jogo.tempo, jogo.gente.values());
      if (L && p.bola == null) { p.bola = [aoGol(jogo.bola.x, p.i.l), jogo.bola.z - MEIO]; p.comeca = jogo.tempo; }
      if (L && L.s >= tk - 0.03 && p.batida == null) {
        p.batida = jogo.tempo; const outros = [...jogo.gente.values()].filter(g => g !== p.bate && g.marca !== "vm" && !(g.s === "G" && g.l !== p.i.l)), gol = [...jogo.gente.values()].find(g => g.s === "G" && g.l !== p.i.l); p.naArea = outros.filter(g => naAreaOuMeiaLua(p.i.l, g.x, g.z, -0.05)).length; p.longe = Math.min(...outros.map(g => Math.hypot(aoGol(g.x, p.i.l) - marca, g.z - MEIO))); p.goleiro = aoGol(gol.x, p.i.l); p.ve = [gol, p.bate].every(g => antes.get(g?.id)?.ve);
      }
      if (L && p.batida != null && p.rot.fim && p.rot.fim !== "fora") p.entraram = Math.max(p.entraram ?? 0, [...jogo.gente.values()].filter(g => g.s !== "G" && g !== p.bate && aoGol(g.x, p.i.l) < area[0]).length); if (p.batida != null && !x) p = null;
    }
    campo.livrar?.();
  }
  Object.assign(MOT, era0);
}, 90000);

test("a falta é dentro da área, com queda, apito e reclamação, e quem bate quase nunca é quem caiu", () => {
  expect(l.length).toBeGreaterThan(8);
  for (const p of l) { expect(p.falta, p.rot.jogada).toBeDefined(); expect(p.onde[0], p.rot.jogada).toBeLessThan(area[0]); expect(Math.abs(p.onde[1])).toBeLessThan(area[1] / 2); expect(p.caido).toBe("caido"); expect(p.caiu.l).toBe(p.i.l); expect(p.fez.l).not.toBe(p.i.l); expect(p.apito).toBe(true); expect(p.bate.id).toBe(p.i.id); if (!p.pulou) { expect(p.reclamam).toBeGreaterThanOrEqual(2); expect(p.aviso).toBeGreaterThanOrEqual(p.falta - p.t0); } }
  expect(l.filter(p => p.caiu === p.bate).length / l.length).toBeLessThan(0.3);
  // em pontos variados, e não sempre na marca
  const z = l.map(p => p.onde[1]); expect(Math.max(...z) - Math.min(...z)).toBeGreaterThan(8);
});
test("o batedor leva a bola nas mãos e a põe na marca, e a batida sai uns 12 s (de tela) depois da falta", () => {
  for (const p of l) { expect(p.bola[0], p.rot.jogada).toBeCloseTo(marca, 0); expect(Math.abs(p.bola[1])).toBeLessThan(0.2); if (p.pulou) continue; expect(p.alto, "nas mãos").toBeGreaterThan(0.7); expect(p.pos).toBeLessThan(9.5); const s = (p.batida - p.falta) / R; expect(s, p.rot.jogada).toBeGreaterThan(11); expect(s, `${p.rot.jogada}, à espera: ${p.espera}`).toBeLessThan(14); }
});
test("na batida, ninguém na área nem na meia-lua, e o goleiro em cima da linha, com ele e o batedor na tela", () => {
  for (const p of l) { expect(p.batida, p.rot.jogada).toBeDefined(); expect(p.naArea, p.rot.jogada).toBe(0); expect(p.longe).toBeGreaterThan(CAMPINHO.raio); expect(p.goleiro).toBeLessThan(1); expect(p.ve, p.rot.jogada).toBe(true); }
});
test("depois dela, os outros entram na área atrás da sobra", () => { const e = l.filter(p => p.entraram != null); if (e.length) expect(Math.max(...e.map(p => p.entraram))).toBeGreaterThan(2); });
test("um toque depois da falta vai direto à batida; ninguém salta nem corre mais do que uma pessoa", () => {
  const q = l.filter(p => p.pulou); expect(q.length).toBeGreaterThan(1); for (const p of q) expect(p.batida - p.falta).toBeLessThan(6.5); expect(saltos).toEqual([]); expect(corre).toBeLessThan(12.5);
});
test("os lugares: todos fora da área e da meia-lua, atrás da bola, sem ninguém em cima de ninguém, dos dois lados", () => {
  for (const s of ["h", "a"]) {
    const f = s === "h" ? 1 : -1, jog = ["h", "a"].flatMap(t => Array.from({length: 11}, (_, i) => ({id: (t === "h" ? 0 : 20) + i, l: t, s: i ? i < 5 ? "D" : i < 9 ? "M" : "A" : "G", x: (s === "h" ? 70 : 30) + (i % 4) * 5 * f, y: 6 + i * 5}))), bate = jog.find(j => j.l === s && j.s === "A"), gol = jog.find(j => j.l !== s && j.s === "G"), fixos = new Map([[bate.id, [s === "h" ? 84 : 16, 30]], [gol.id, [s === "h" ? 99.6 : 0.4, MEIO]]]), r = lugaresNoPenalti(s, jog, fixos);
    expect(r.size).toBe(20); for (const [id, [x, y]] of r) { expect(naAreaOuMeiaLua(s, x, y)).toBe(false); expect(s === "h" ? W - x : x).toBeGreaterThan(marca); expect(Math.min(x, y, W - x, H - y)).toBeGreaterThan(0.5); for (const [o, [a, b]] of r) if (o !== id) expect(Math.hypot(a - x, b - y)).toBeGreaterThan(1.5); }
  }
  expect(HORA.pronto).toBeCloseTo(A.PENALTI_MS / 1000, 5);
});
