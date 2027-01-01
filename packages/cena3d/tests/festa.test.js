// A festa do gol no campinho: a câmera chega perto de quem marcou, sem trancos; os companheiros correm até ele e vibram; e a torcida e o banco do
// time dele se levantam. Numa grande chance perdida, a torcida só reage de leve.
import {aSorte} from "./sorte.js";  // a sorte que se repete, antes do motor
import {Vector3} from "three";
import {beforeAll, expect, test, vi} from "vitest";
import {criarArena} from "../src/arena.ts";
import {MEDIDAS_CAMPO as M, criarCampo} from "../src/campo.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const DT = 1 / 60, gols = [], v = new Vector3(), cores = {h: ["#c00", "#fff"], a: ["#00c", "#ff0"]};
let A;
beforeAll(async () => {
  A = await import("@jogo/motor/aovivo"); const R = A.ritmoDoCampo({}), C = await import("@jogo/motor/comandos"), {quadrosDaCena} = await import("@jogo/motor/campo"), {minhaPartida} = await import("@jogo/motor/engine/rodada"), {roteiroGol} = await import("@jogo/motor/replay"), {BASE, setG} = await import("@jogo/motor/estado");
  aSorte(8); const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G); let agora = 0;
  for (let n = 0; n < 9;) {
    if (C.proximoPasso(G) !== "jogo") continue; if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; } n++; A.iniciarAoVivo(vv); const P = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, P, {proporcao: 1.5, sombra: 64, numero: () => 9}));
    for (let k = 0, feitos = 0; k < 400 && G.partida && G.partida.min < 88; k++) {
      A.passo(G, vv, agora += 10000); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } if (!G.partida) break; const i = P.ev.length - 1; if (i < feitos || P.ev[i]?.[1] !== "gol") continue; feitos = P.ev.length;
      for (const {q} of quadrosDaCena(G, P, G.partida.min, null, true, false)) campo.jogada(q, true); const rot = roteiroGol(G, P, i); campo.encena(rot, rot.tGol * rot.dur / 1000 - 0.4); const p = campo.jogo.noLance, quem = rot.atores.find(a => a.papel === "a").id, g = {nome: rot.jogada, visto: 0, n: 0, perto: [], tranco: 0, longe: 0, fov: []}, soma = () => { const a = p.lugar(p.ator(quem)), m = [...campo.jogo.gente.values()].filter(o => o.l === rot.l && o.s !== "G" && p.ator(o.id) < 0).map(o => Math.hypot(o.x - a.x, o.z - a.z)); return m.reduce((u, w) => u + w, 0) / m.length; }; let d0 = null, w0 = null;
      for (const fim = Math.min(p.dura, p.tGol + A.LANCE_MS.festa / 1000) - 0.05; p.s < fim;) {
        campo.passo(DT * R); const u = (p.s - p.tGol) / R, a = p.lugar(p.ator(quem)), {camera} = campo, d = camera.getWorldDirection(new Vector3()); if (!g.perto.length && u > 0) g.perto.push(soma());
        if (u > 1.4) { g.n++; v.set(a.x, M.corpo, a.z).project(camera); if (Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.9) g.visto++; g.longe = camera.position.distanceTo(new Vector3(a.x, 1, a.z)); }
        if (d0) { const w = d.angleTo(d0) * 180 / Math.PI / DT; if (w0 != null) g.tranco = Math.max(g.tranco, Math.abs(w - w0)); w0 = w; } d0 = d.clone();
      }
      g.perto.push(soma()); g.dura = rot.dur / 1000 - p.tGol; gols.push(g);
    }
    campo.livrar(); if (G.partida) A.pularParaOFim(G, vv);
  }
});

test("a comemoração dura uns 3 s, e a cena do gol não acaba antes dela", () => { expect(A.LANCE_MS.festa / 1000 / A.ritmoDoCampo({})).toBeCloseTo(3, 1); expect(gols.length).toBeGreaterThan(8); for (const g of gols) expect(g.dura * 1000, g.nome).toBeGreaterThan(A.LANCE_MS.festa); });
test("a câmera chega perto de quem marcou, sem trancos, e não o perde de vista", () => {
  for (const g of gols) { expect(g.visto / g.n, g.nome).toBeGreaterThan(0.9); expect(g.longe, g.nome).toBeLessThan(24); expect(g.tranco, `tranco ${g.nome}`).toBeLessThan(8); }
});
test("os companheiros correm até ele", () => { for (const g of gols) expect(g.perto[1], g.nome).toBeLessThan(g.perto[0] - 8); });
test("a torcida e o banco do time que marcou se levantam; os do outro ficam no lugar", () => {
  const arena = criarArena(cores), malhas = []; arena.grupo.traverse(o => { if (o.isMesh) malhas.push(o); }); const pulam = malhas.filter(o => o.geometry.attributes.fase), pulo = new Map(pulam.map(o => { const s = {uniforms: {}, vertexShader: "#include <begin_vertex>"}; o.material.onBeforeCompile(s); expect(s.vertexShader).toContain("transformed.y"); return [o.material, s.uniforms.uPulo]; }));
  const ve = () => pulam.filter(o => o.visible).length, altos = () => [...pulo.values()].filter(u => u.value > 0.05).length; arena.vibra(0, 0, 0); const antes = ve(), sentados = pulam.filter(o => o.visible); expect(altos()).toBe(0);
  arena.vibra(1, 0, 1); expect(ve()).toBe(antes); expect(altos()).toBe(2); expect(sentados.filter(o => !o.visible).length, "o banco do mandante").toBe(1); arena.vibra(0, 1, 1); expect(altos()).toBe(2); arena.vibra(0, 0, 2); expect(altos()).toBe(0); expect(sentados.every(o => o.visible)).toBe(true); arena.livrar();
});
