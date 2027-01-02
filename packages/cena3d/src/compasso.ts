// O tempo de cada quadro da tela, sem tremor, e o quanto o desenho alivia num aparelho que não acompanha (na versão web e no app).

/** quanto cada quadro anda (ms): as horas dos quadros chegam com um pouco de ruído, e o que se move aos solavancos disso não
 *  parece liso. Cada quadro anda a média dos últimos; a diferença fica guardada e volta quando passa de 5 ms, então o total é
 *  sempre o do relógio. Devolve quem recebe a hora de cada quadro (a do requestAnimationFrame); o primeiro não anda nada.
 *  atraso: depois de um engasgo, o tempo perdido (até isto, em ms) volta aos poucos, num passo só um pouco maior, e ninguém pula de lugar; o que
 *  passa disso não volta. Sem ele, um engasgo anda todo de uma vez */
export function compasso(atraso = 0): (agora: number) => number {
  let antes: number | null = null, media = 1000 / 60, sobra = 0, lentos = 0;
  return agora => {
    if (antes == null || agora < antes) { antes = agora; return 0; }
    const foi = agora - antes; antes = agora;
    if (!atraso) { if (foi > 60) { const tudo = foi + sobra; sobra = 0; return tudo; } media += (foi - media) * 0.1; sobra += foi; const anda = Math.abs(sobra - media) < 5 ? media : sobra; sobra -= anda; return anda; }
    // um quadro muito lento sozinho é um engasgo, e quase não muda a média; vários seguidos são o passo deste aparelho
    lentos = foi > 2.2 * media ? lentos + 1 : 0; media += (Math.min(foi, 110) - media) * (lentos > 2 ? 0.4 : lentos ? 0.03 : 0.1); sobra = Math.min(sobra + foi, media + atraso);
    const falta = sobra - media, anda = falta < -5 ? sobra : falta > 5 ? media + Math.min(falta, media * 0.35) : media; sobra -= anda; return anda;
  };
}

/** Os degraus de qualidade (quadros por segundo, nitidez): quando o aparelho não acompanha, desce um; depois de um tempo acompanhando,
 *  tenta subir de novo. Se não dá certo, a tentativa seguinte espera o dobro */
export interface Degraus {/** 0: o melhor */ readonly degrau: number; /** desce um (false: já está no último) */ desce(agora: number): boolean; /** a cada quadro: ele acompanha (bem)? true: acabou de subir um */ anda(agora: number, bem: boolean): boolean}
export function criarDegraus(quantos: number, espera = 8000): Degraus {
  let d = 0, desde = -1, subiu = -Infinity, quanto = espera;
  return {
    get degrau() { return d; },
    desce(agora) { if (d >= quantos - 1) return false; quanto = agora - subiu < espera ? Math.min(quanto * 2, espera * 16) : espera; d++; desde = agora; return true; },
    anda(agora, bem) { if (!bem || desde < 0) desde = agora; if (!d || agora - desde < quanto) return false; d--; subiu = desde = agora; return true; }
  };
}

/** A qualidade que cabe no aparelho, decidida pelos quadros: abaixo de uns 45 por segundo, desce um degrau de cada vez (dois, se está muito longe), até acompanhar. Se
 *  chega ao último e não adiantou (a tela só faz 30, para poupar bateria, ou o que pesa não é o desenho), tudo volta ao melhor, e ele só tenta de novo
 *  bem depois. Acompanhando com folga por um tempo, tenta subir um */
export interface Qualidade {/** 0: o melhor */ readonly degrau: number; /** a cada quadro, a hora e quanto ele levou (ms). true: o degrau mudou */ quadro(agora: number, foi: number): boolean}
export function criarQualidade(quantos: number, {lento = 22, bom = 19, janela = 1200, espera = 8000} = {}): Qualidade {
  let d = 0, n = 0, soma = 0, /* a média antes de descer o primeiro */ m0 = 0, /* desde quando ele acompanha com folga */ desde = -1, subiu = -Infinity, quanto = espera, /* não adiantou: até quando nem tenta */ solta = -Infinity, castigo = 60000;
  return {
    get degrau() { return d; },
    quadro(agora, foi) {
      // (decide por um bom tanto de quadros de cada vez: um engasgo sozinho não conta como lentidão)
      n++; soma += Math.min(foi, 110); if (soma < janela || n < 6) return false; const m = soma / n; n = soma = 0; if (desde < 0 || m >= bom) desde = agora;
      if (agora < solta) return false;
      if (m > lento) {
        if (d < quantos - 1) { if (!d) m0 = m; quanto = agora - subiu < espera ? Math.min(quanto * 2, espera * 16) : espera; d = Math.min(quantos - 1, d + (m > 45 ? 2 : 1)); return true; }
        if (!d || m < m0 * 0.88 || m > 60) return false;
        d = 0; solta = agora + castigo; castigo = Math.min(castigo * 2, 960000); return true;
      }
      if (!d || agora - desde < quanto) return false; d--; subiu = desde = agora; return true;
    }
  };
}
