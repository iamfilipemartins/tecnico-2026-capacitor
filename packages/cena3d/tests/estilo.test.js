// A estratégia no campinho (src/estilo.ts): cada uma muda o passe, a marcação e o contra-ataque, e as quatro se distinguem no mesmo jogo.
import "../../motor/tests/sorte.js";  // a sorte que se repete, antes do motor
import {beforeAll, expect, test} from "vitest";
import * as A from "@jogo/motor/aovivo";
import * as C from "@jogo/motor/comandos";
import {CAMPINHO, quadroDoCampo, quadroVivo} from "@jogo/motor/campo";
import {minhaPartida} from "@jogo/motor/engine/rodada";
import {BASE, setG} from "@jogo/motor/estado";
import {MEDIDAS_CAMPO as M} from "../src/campo.ts";
import {ESTILOS, estiloDe, junta, naLinha, procura} from "../src/estilo.ts";
import {criarJogo} from "../src/jogadas.ts";

const W = CAMPINHO.larg, DT = 1 / 60, quadros = [], r = {}, EST = ["equilibrado", "posse", "retranca", "ataque"]; let noMotor = null;
// os mesmos minutos do motor, jogados pelo mandante com cada estratégia
beforeAll(() => {
  globalThis.reiniciarSorte(5); const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G);
  let agora = 0;
  for (let n = 0; n < 5;) {
    if (C.proximoPasso(G) !== "jogo") continue; if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; } n++; A.iniciarAoVivo(vv); const P = minhaPartida(G), l = []; quadros.push(l); noMotor ??= quadroVivo(G, P, quadroDoCampo(G, P, 1));
    for (let k = 0, v = -1; k < 400 && G.partida && G.partida.min < 88; k++) { if (v !== G.partida.min) { v = G.partida.min; l.push(quadroVivo(G, P, quadroDoCampo(G, P, v))); } A.passo(G, vv, agora += 10000); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } } if (G.partida) A.pularParaOFim(G, vv);
  }
  for (const e of EST) {
    const s = r[e] = {linha: [], passe: [], perto: [], recebe: {G: 0, D: 0, M: 0, A: 0}};
    for (const l of [...quadros, ...quadros]) {
      const jogo = criarJogo(M); let era = null, de = null, desde = 0;
      l.forEach((q, i) => {
        jogo.quadro({...q, est: {h: e, a: "equilibrado"}}, !i);
        for (let t = 0; t < A.MIN_MS / 1000 * A.ritmoDoCampo({}); t += DT) {
          jogo.passo(DT); const b = jogo.bola, meus = [...jogo.gente.values()].filter(g => g.l === "h" && g.marca !== "vm");
          desde = jogo.posse === "a" ? desde + DT : 0; if (desde > 1 && b.x > 50 && b.x < 90) { const D = meus.filter(g => g.s === "D"); s.linha.push(D.reduce((t, g) => t + g.x, 0) / D.length); s.perto.push(meus.filter(g => g.s !== "G" && Math.hypot(g.x - b.x, g.z - b.z) < 9).length); }
          // o passe: de quem bate nela para um companheiro
          const {fase, dono} = jogo; if (fase === "voo" && era?.fase === "arma" && dono && era.dono && dono.l === "h" && era.dono.l === "h" && dono !== era.dono) { s.recebe[dono.s]++; de = {x: b.x, z: b.z}; } else if (fase !== "voo" && de) { s.passe.push(Math.hypot(b.x - de.x, b.z - de.z)); de = null; } era = {fase, dono};
        }
      });
    }
  }
});
if (process.env.VER) test("números", () => { for (const e of EST) console.log(e, r[e].passe.length, media(r[e].linha).toFixed(1), media(r[e].passe).toFixed(1), media(r[e].perto).toFixed(2), JSON.stringify(r[e].recebe)); });
const media = l => l.reduce((a, b) => a + b, 0) / l.length, parte = (e, s) => r[e].recebe[s] / Object.values(r[e].recebe).reduce((a, b) => a + b, 0);

test("o motor diz a estratégia de cada time e o nível de cada um em campo", () => {
  expect(Object.keys(noMotor.est)).toEqual(["h", "a"]); for (const e of Object.values(noMotor.est)) expect(EST).toContain(e);
  expect(noMotor.jog.every(g => noMotor.nivel[g.id] >= -1 && noMotor.nivel[g.id] <= 1)).toBe(true); expect(estiloDe(undefined)).toBe(ESTILOS.equilibrado);
});
test("sem a bola, a retranca espera atrás e o ataque total marca na frente", () => {
  const [eq, , re, at] = EST.map(e => media(r[e].linha)); expect(re).toBeLessThan(eq - 2); expect(at).toBeGreaterThan(eq + 2);
});
test("com a bola, a posse toca curto e por trás; a retranca sai direto", () => {
  expect(media(r.posse.passe)).toBeLessThan(media(r.retranca.passe) - 1); expect(parte("posse", "D")).toBeGreaterThan(parte("equilibrado", "D")); expect(parte("retranca", "D")).toBeLessThan(parte("posse", "D") - 0.1);
});
test("a jogada passa pelo meio, e quem não tem a bola joga junto", () => {
  expect(parte("equilibrado", "A")).toBeLessThan(0.42); expect(parte("equilibrado", "M") + parte("equilibrado", "D")).toBeGreaterThan(0.5); expect(media(r.equilibrado.perto)).toBeGreaterThan(1.4);
});
test("os pesos: atrás a bola procura a defesa, na frente o ataque; a linha nunca passa do teto dela", () => {
  expect(procura("D", 15)).toBeGreaterThan(procura("A", 15)); expect(procura("A", 90)).toBeGreaterThan(procura("D", 90)); expect(junta("M", 60, 20)).toBeLessThan(40); expect(junta("M", 25, 20)).toBe(25);
  for (const e of Object.values(ESTILOS)) for (let u = 0; u <= W; u += 5) expect(naLinha(e, u, 12)).toBeLessThanOrEqual(e.linha[1]);
});
