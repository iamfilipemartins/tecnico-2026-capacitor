// As jogadas do campinho ao vivo (src/jogadas.ts), sem desenho, em partidas inteiras do motor, com o relógio da tela: a bola vai
// de pé em pé, ninguém pula de lugar nem sai do campo, a posse segue a do motor, os passes chegam, os chutes que o motor conta
// aparecem com o goleiro no lance, e quem sai do jogo larga a bola.
import "../../motor/tests/sorte.js";  // a sorte que se repete, antes do motor
import {beforeAll, expect, test} from "vitest";
import * as A from "@jogo/motor/aovivo";
import * as C from "@jogo/motor/comandos";
import {CAMPINHO, quadrosDaCena} from "@jogo/motor/campo";
import {minhaPartida} from "@jogo/motor/engine/rodada";
import {BASE, setG} from "@jogo/motor/estado";
import {MEDIDAS_CAMPO} from "../src/campo.ts";
import {criarJogo} from "../src/jogadas.ts";

const {larg: W, alt: H} = CAMPINHO, DT = 1 / 60, PARTIDAS = 32;
// a soma de tudo o que aconteceu em n partidas, conferindo cada quadro
const T = {partidas: 0, passes: 0, certos: 0, cortes: 0, botes: 0, chutes: 0, defesas: 0, cruzamentos: 0, lancamentos: 0}; let ruim, quadros = 0, juntos = 0, maior = 0, bolaMaior = 0, corridas = 0, fora = 0, chutesMotor = 0; const posses = [];
beforeAll(() => {
  ruim = []; globalThis.reiniciarSorte(+(process.env.SEMENTE ?? 5));
  const G = C.novaCarreira(BASE, "TEM", false), vv = A.novoAoVivo(); setG(G);
  for (let k = 0; k < 400 && T.partidas < PARTIDAS; k++) {
    if (C.proximoPasso(G) !== "jogo") continue;
    if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; }
    T.partidas++; A.iniciarAoVivo(vv); const P = minhaPartida(G), jogo = criarJogo(MEDIDAS_CAMPO); let t = 0, era = null, vista = -1, q = null, naCena = 0, noMotor = 0, n = 0, noCanto = false;
    for (let k = 0; k < 150 && G.partida && G.partida.min < 90; k++) {  // (um goleiro expulso sem troca segura o relógio)
      if (vista !== G.partida.min) { vista = G.partida.min; for (const x of quadrosDaCena(G, P, vista, era, false)) { q = x.q; era = q.lance; jogo.quadro(q, x.corte); if (x.corte) fora = 2; } }
      for (let s = 0; s < A.MIN_MS / 1000 * A.ritmoDoCampo({}) - 1e-9; s += DT) {
        // na defesa, o goleiro aparece onde o corpo dele está no salto
        const onde = g => { const d = jogo.defesa(g); return d ? [d.x, d.z] : [g.x, g.z]; }, antes = new Map([...jogo.gente.values()].map(g => [g.id, onde(g)])), b0 = {...jogo.bola}, fase0 = jogo.fase; jogo.passo(DT); quadros++;
        const b = jogo.bola, passou = Math.hypot(b.x - b0.x, b.y - b0.y, b.z - b0.z); if (b.y < MEDIDAS_CAMPO.bola - 1e-6) ruim.push("bola enterrada"); if (![b.x, b.y, b.z].every(Number.isFinite)) ruim.push("bola sem lugar");
        // o tiro de meta e o escanteio são com outra bola: são as únicas vezes em que ela muda de lugar
        const canto = jogo.parada?.tipo === "esc" && jogo.parada.vem, outra = canto && !noCanto; noCanto = canto;
        if (fora > 0) fora--; else if (!outra && !(fase0 === "fora" && jogo.fase !== "fora")) { bolaMaior = Math.max(bolaMaior, passou); if (passou > 1.6) ruim.push(`bola pulou ${passou.toFixed(1)} de ${fase0} para ${jogo.fase}`); }
        const l = [...jogo.gente.values()].filter(g => g.marca !== "vm"); for (const g of l) { const a = antes.get(g.id); if (a) { const o = onde(g), d = Math.hypot(o[0] - a[0], o[1] - a[1]); maior = Math.max(maior, d); if (d * 60 > 4.5) corridas++; } if (g.x < -3.5 || g.x > W + 3.5 || g.z < -2 || g.z > H + 2) ruim.push(`fora do campo ${g.x.toFixed(0)} ${g.z.toFixed(0)}`); }
        if (quadros % 20 === 0) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (Math.hypot(l[i].x - l[j].x, l[i].z - l[j].z) < 0.35 * MEDIDAS_CAMPO.corpo) juntos++;
        naCena += jogo.posse === "h" ? 1 : 0; noMotor += q.posse === "h" ? 1 : 0; n++;
      }
      t += A.MIN_MS + 9000; A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } }
    }
    for (const k of Object.keys(jogo.contas)) T[k] += jogo.contas[k]; chutesMotor += q.chutes.h[0] + q.chutes.a[0];
    posses.push([naCena / n, noMotor / n]);
    if (G.partida) A.pularParaOFim(G, vv);
  }
}, 120000);

test("ninguém pula de lugar nem sai do campo, e a bola nunca pula nem afunda", () => {
  expect(T.partidas).toBe(PARTIDAS); expect([...new Set(ruim)].slice(0, 8)).toEqual([]);
  expect(maior * 60, "unidades por segundo").toBeLessThan(12); expect(bolaMaior * 60).toBeLessThan(45); expect(juntos / (quadros / 20), "pares no mesmo lugar por quadro").toBeLessThan(0.08);
});
test("a troca de passes: a maioria chega, com corte e bote de vez em quando, e a posse acompanha a do motor", () => {
  expect(T.passes / T.partidas).toBeGreaterThan(10); expect(T.certos / T.passes).toBeGreaterThan(0.6); expect(T.cortes + T.botes).toBeGreaterThan(3);
  expect(corridas).toBeGreaterThan(200); expect(T.lancamentos).toBeGreaterThan(3); expect(T.cruzamentos).toBeGreaterThan(0);
  // a parte do mandante na posse fica perto da do motor: em cada partida (são só uns 20 segundos, e uma
  // posse só acaba numa chance natural de perder a bola) e, mais ainda, na média
  const longe = posses.map(([cena, motor]) => Math.abs(cena - motor)); longe.sort((a, b) => b - a); expect(longe[0]).toBeLessThan(0.65); expect(longe[1]).toBeLessThan(0.45); expect(longe.reduce((t, x) => t + x, 0) / longe.length).toBeLessThan(0.22);
});
test("os chutes: só os que o motor contou, e os que vão no gol têm a defesa do goleiro", () => {
  expect(T.chutes).toBeGreaterThan(T.partidas * 0.8); expect(T.chutes).toBeLessThanOrEqual(chutesMotor); expect(T.defesas).toBeGreaterThan(2); expect(T.defesas).toBeLessThan(T.chutes);
});
