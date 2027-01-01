// Rever os lances depois do apito final (src/rever.ts): todo gol, pênalti perdido e cobrança do seu jogo tem cena, com quem fez o lance
// e o placar daquele momento; a cena que passou ao vivo é a mesma que se vê depois; e o jogo reaberto refaz as dele.
import {beforeAll, expect, test, vi} from "vitest";
import {motorNovo} from "../motor.js";
vi.mock("../../src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

let M, A, C, R, V, T, Q;
beforeAll(async () => {
  M = await motorNovo();
  A = await import("../../src/aovivo.ts"); C = await import("../../src/comandos.ts"); R = await import("../../src/engine/rodada.ts");
  V = await import("../../src/rever.ts"); T = await import("../../src/rotulos.ts"); Q = await import("../../src/consultas.ts");
});
/** joga uma partida ao vivo, minuto a minuto, até o apito final (e a disputa, se houver); devolve as cenas que passaram */
function aoVivo(G) {
  const vv = Object.assign(A.novoAoVivo(), {deixas: true, chances: true}), cenas = new Map(); let t = 0; vv.pausa = null;
  const anota = () => { const rot = vv.gol?.rep?.rot; if (rot && rot.ch == null) cenas.set(rot.disp != null ? `d${rot.disp}` : `${rot.i}`, rot); };
  for (let n = 0; n < 60000 && G.partida; n++) {
    t += 50; A.passo(G, vv, t); anota();
    if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { R.minhaPartida(G).pend.length = 0; vv.pausa = null; } }
  }
  return cenas;
}
/** confere cada lance do jogo j: a cena existe, é de quem fez o lance, e o placar anda até o do fim */
function confere(G, j) {
  const l = V.lancesParaRever(G, j), gols = j.ev.filter(e => e[1] === "gol"), pps = j.ev.filter(e => e[1] === "pp"), seq = j.pen?.seq ?? [];
  expect(l.map(x => x.tipo).sort()).toEqual([...gols.map(() => "gol"), ...pps.map(() => "pp"), ...seq.map(() => "pen")].sort());
  let ant = 0; for (const x of l) {
    const rot = V.cenaParaRever(G, j, x), onde = `${j.h}×${j.a} ${x.tipo} ${x.i}`; expect(rot, onde).not.toBeNull(); expect(rot.l, onde).toBe(x.l);
    const t = T.rotulosDaCena(G, V.comoPartida(j), rot); expect(t.autor.id, onde).toBe(x.autor); expect(t.nomes, onde).toBeTruthy(); expect(rot.fim === undefined || rot.fim === "gol", onde).toBe(x.ok); if (x.ok) expect(t.medida, onde).toMatch(/^(a \d+ m do gol|\d+ m · \d+ km\/h)$/); else expect(t.medida, onde).toBeNull();
    if (x.tipo === "gol") { expect(x.gh + x.ga, onde).toBe(++ant); expect(x.autor).toBe(j.ev[x.i][2]); expect(x.min).toBe(j.ev[x.i][0]); }
  }
  const ug = l.filter(x => x.tipo === "gol").at(-1); if (ug) expect([ug.gh, ug.ga]).toEqual([j.gh, j.ga]);
  const up = l.filter(x => x.tipo === "pen").at(-1); if (up) expect([up.gh, up.ga]).toEqual([j.pen.h, j.pen.a]);
  return l;
}

test("o que passou ao vivo é o que se vê de novo; reaberto o jogo, a cena é refeita, com o mesmo lance", () => {
  let vistas = 0;
  for (const s of [3, 8, 21]) {
    globalThis.reiniciarSorte(s); const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G; G.rep = C.REPLAY_CHANCES; C.proximoPasso(G);
    const cenas = aoVivo(G), j = Q.meuJogo(G), l = confere(G, j);
    // (de duas chances no mesmo minuto, só a última passa ao vivo: o pênalti perdido pode não ter sido visto, e aí é refeito)
    for (const x of l) { const v = cenas.get(x.tipo === "pen" ? `d${x.i}` : `${x.i}`); if (!v && x.tipo === "pp") continue; expect(v, `lance ${x.i}`).toBeTruthy(); expect(V.cenaParaRever(G, j, x)).toBe(v); vistas++; }
    // guardado e reaberto: os mesmos lances, com as cenas refeitas
    const c = M.compactar(G), G2 = M.descompactar(c.meta, c.jog, M.BASE); M.G = G2; const j2 = Q.meuJogo(G2);
    expect(confere(G2, j2)).toEqual(l);
    for (const x of l) { const a = V.cenaParaRever(G, j, x), b = V.cenaParaRever(G2, j2, x); expect(b).not.toBe(a); expect(b.jogada).toBe(a.jogada); expect(b.atores.find(z => z.papel === "a").k).toBe(a.atores.find(z => z.papel === "a").k); }
  }
  expect(vistas).toBeGreaterThan(5);
});

test("com os jogos pulados, todo gol, pênalti perdido e cobrança tem cena para rever", () => {
  const n = {gol: 0, pp: 0, pen: 0};
  for (const s of [5, 17]) {
    globalThis.reiniciarSorte(s); const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G;
    for (let k = 0; k < 90 && G.fase !== "fim"; k++) {
      C.proximoPasso(G); if (!G.partida) continue;
      const vv = A.novoAoVivo(); A.pularParaOFim(G, vv); if (G.partida) A.pularDisputa(G, vv); if (G.partida) A.apitoFinal(G, vv);
      const j = Q.meuJogo(G); if (j) for (const x of confere(G, j)) n[x.tipo]++;
    }
  }
  expect(n.gol).toBeGreaterThan(120); expect(n.pp).toBeGreaterThan(0); expect(n.pen).toBeGreaterThan(0);
});

test("o nome do botão conta os lances", () => {
  const g = {tipo: "gol"}, p = {tipo: "pp"};
  expect(V.nomeDoRever([g])).toBe("Rever o gol (1)"); expect(V.nomeDoRever([g, g, g])).toBe("Rever os gols (3)"); expect(V.nomeDoRever([g, p])).toBe("Rever os lances (2)"); expect(V.nomeDoRever([p])).toBe("Rever o lance (1)");
});
