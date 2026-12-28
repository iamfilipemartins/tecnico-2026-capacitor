// O tempo de cada quadro da tela, sem tremor (na versão web e no app).

/** quanto cada quadro anda (ms): as horas dos quadros chegam com um pouco de ruído, e o que se move aos solavancos disso não
 *  parece liso. Cada quadro anda a média dos últimos; a diferença fica guardada e volta quando passa de 5 ms, então o total é
 *  sempre o do relógio. Devolve quem recebe a hora de cada quadro (a do requestAnimationFrame); o primeiro não anda nada */
export function compasso(): (agora: number) => number {
  let antes: number | null = null, media = 1000 / 60, sobra = 0;
  return agora => {
    if (antes == null || agora < antes) { antes = agora; return 0; }
    const foi = agora - antes; antes = agora; if (foi > 60) { const tudo = foi + sobra; sobra = 0; return tudo; }  // um engasgo: anda tudo de uma vez
    media += (foi - media) * 0.1; sobra += foi; const anda = Math.abs(sobra - media) < 5 ? media : sobra; sobra -= anda; return anda;
  };
}
