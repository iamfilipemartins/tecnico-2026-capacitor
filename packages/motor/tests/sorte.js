// Números aleatórios e relógio previsíveis nos testes. O motor guarda Math.random ao carregar (rng = Math.random), então
// a troca acontece antes de qualquer import do jogo; a semente é reiniciada por reiniciarSorte().
export function criarSorte(semente = 1) {
  let s = semente >>> 0;
  return {
    reiniciar(x) { s = x >>> 0; },
    proximo() { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  };
}
export const AGORA = 1797000000000;
const sorte = criarSorte();
Math.random = () => sorte.proximo();
Date.now = () => AGORA;
globalThis.reiniciarSorte = x => sorte.reiniciar(x);
// cada consulta ao índice de elencos (engine/nucleo.ts) é conferida contra a varredura de G.P
globalThis.conferirIndiceElenco = true;
