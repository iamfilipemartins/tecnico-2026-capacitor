// O motor não pode mudar sem querer. Este teste joga temporadas inteiras com a base fictícia e sorte fixa e compara o
// jogo salvo depois de cada passo (rodada, fase da Copa, playoff, entressafra, dia da pré-temporada) com o registrado em
// __snapshots__/motor-fixo.test.js.snap: um hash por passo. O motor registrado foi conferido, passo a passo, contra o do
// artefato quando o código foi dividido em módulos.
// Mudou o motor de propósito (regra, calibragem)? Rode `npx vitest run -u` e confira no commit o que mudou no registro.
import {describe, expect, test} from "vitest";
import crypto from "node:crypto";
import {motorNovo, passo} from "../motor.js";

const CASOS = [
  {clube: "TEM", semente: 11, temporadas: 2},   // Série A, time forte
  {clube: "GAR", semente: 29, temporadas: 1},   // Série B
  {clube: "TUI", semente: 7, temporadas: 1}     // Série A, time fraco
];
const hash = c => crypto.createHash("sha256").update(c.meta + "\n" + c.jog).digest("hex").slice(0, 12);

describe("motor igual ao registrado", () => {
  for (const {clube, semente, temporadas} of CASOS) {
    test(`${clube}, semente ${semente}, ${temporadas} temporada(s)`, async () => {
      const M = await motorNovo();
      globalThis.reiniciarSorte(semente);
      M.G = M.novoJogo(M.BASE, clube, false);
      const fim = M.G.temp + temporadas, passos = [`início: ${hash(M.compactar(M.G))}`];
      while (M.G.temp < fim && passos.length < 400) {
        passo(M, M.G);
        passos.push(`${passos.length} ${M.G.fase} ${M.G.temp}/${M.G.rod}: ${hash(M.compactar(M.G))}`);
      }
      expect(M.G.temp).toBe(fim);
      expect(passos.length).toBeGreaterThan(50 * temporadas);
      expect(passos).toMatchSnapshot();
    });
  }
});
