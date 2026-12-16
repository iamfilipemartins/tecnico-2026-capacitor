// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {MOT, fe, indices, rendeFolego, rng} from "./nucleo.js";
import {MINIMO, banco, contar, fazerTroca, ficarSem, papel, podeTrocar, reservaPara, temGoleiro, trocar} from "./partida.js";

// ---------- sem goleiro em campo ----------
// Goleiro expulso (ou machucado sem reposição): se ainda der para trocar e houver goleiro no banco,
// sai um jogador de linha de qualquer posição e entra o goleiro; se não der, um jogador de linha vai
// para o gol até o fim da partida. A vaga que fica vazia passa a ser a desse jogador de linha.
export const vagaDe = (L, id) => L.fora.find(x => x[0] === id);
export const linhaEmCampo = (G, L) => L.on.filter(id => G.P[id].s !== "G");
// quem pode deixar a linha sem a posição ficar abaixo do mínimo (se ninguém puder, qualquer jogador de linha)
export const linhaLivre = (G, L) => { const c = contar(G, L), ls = linhaEmCampo(G, L), ok = ls.filter(id => c[G.P[id].s] > MINIMO[G.P[id].s]); return ok.length ? ok : ls; };
// quem pode ir para o gol: de preferência de uma posição acima do mínimo; nunca um lesionado esperando troca
export const candidatosGol = (G, P, l) => { const L = P.L[l], livres = linhaLivre(G, L).filter(id => !P.pend.includes(id)); return livres.length ? livres : linhaEmCampo(G, L).filter(id => !P.pend.includes(id)); };
export const goleirosNoBanco = (G, P, l) => banco(G, P, l).filter(x => x.s === "G").sort((x, y) => fe(y) - fe(x));
export function trocarPorGoleiro(G, P, l, saiu, sai, entra, m) {
  const L = P.L[l];
  const podeSair = linhaLivre(G, L).includes(sai) || (P.pend.includes(sai) && L.on.includes(sai));  // lesionado sai de qualquer jeito
  if (temGoleiro(G, L) || !podeTrocar(P, l, m) || !podeSair || G.P[entra]?.s !== "G" || !banco(G, P, l).some(p => p.id === entra)) return false;
  fazerTroca(P, l, sai, entra, m);
  const v = vagaDe(L, saiu); if (v) v[2] = sai;
  P.pend = P.pend.filter(x => x !== sai);  // um lesionado pode ser quem sai para o goleiro entrar
  return true;
}
export function improvisarGoleiro(G, P, l, saiu, id, m) {
  const L = P.L[l];
  if (temGoleiro(G, L) || !candidatosGol(G, P, l).includes(id)) return false;
  L.gol = id;
  const v = vagaDe(L, saiu); if (v) v[2] = id;
  P.ev.push([m, "gk", id, l]);
  return true;
}
// quem a IA tira para o goleiro entrar: um lesionado, se houver; senão o atacante mais fraco (depois meia, depois
// defensor), sempre de uma posição acima do mínimo quando houver
export function saiParaGoleiro(G, P, l) {
  const L = P.L[l];
  return linhaEmCampo(G, L).find(id => P.pend.includes(id)) ?? linhaLivre(G, L).sort((x, y) => L.ini.includes(y) - L.ini.includes(x) || "AMD".indexOf(G.P[x].s) - "AMD".indexOf(G.P[y].s) || fe(G.P[x]) - fe(G.P[y]))[0];
}
// quem a IA põe no gol: o defensor mais forte (depois o meia, depois o atacante) entre os que podem deixar a posição
export function improvisadoAuto(G, P, l) {
  return candidatosGol(G, P, l).sort((x, y) => "DMA".indexOf(G.P[x].s) - "DMA".indexOf(G.P[y].s) || fe(G.P[y]) - fe(G.P[x]))[0];
}
export function goleiroAuto(G, P, l, saiu, m) {
  if (temGoleiro(G, P.L[l])) return;
  const gk = podeTrocar(P, l, m) && goleirosNoBanco(G, P, l)[0], sai = gk ? saiParaGoleiro(G, P, l) : null;
  if (gk && sai != null && trocarPorGoleiro(G, P, l, saiu, sai, gk.id, m)) return;
  const z = improvisadoAuto(G, P, l);
  if (z != null) improvisarGoleiro(G, P, l, saiu, z, m);
}
// o goleiro saiu de campo sem reposição: no time do técnico (partida ao vivo) o jogo para e ele decide
export function semGoleiro(G, P, l, id, m, meu) {
  if (temGoleiro(G, P.L[l])) return;
  if (meu) P.golPend = id; else goleiroAuto(G, P, l, id, m);
}
export function expulsar(G, P, l, id, m, meu) {
  const gol = papel(G, P.L[l], id) === "G";
  ficarSem(P, l, id, "vm");
  if (gol) semGoleiro(G, P, l, id, m, meu);
}
export function tirarLesionado(G, P, l, id, m) {
  const r = reservaPara(G, P, l, id), gol = papel(G, P.L[l], id) === "G";
  if (r && trocar(G, P, l, id, r.id, m)) return;
  ficarSem(P, l, id, "les");
  if (gol) goleiroAuto(G, P, l, id, m);
}
// mudança de formação da IA: troca o titular mais fraco de uma das posições "de" (se ela estiver acima do mínimo) pelo
// melhor reserva da posição "para"
export function mudarFormacao(G, P, l, m, de, para) {
  const L = P.L[l], c = contar(G, L), r = banco(G, P, l).filter(x => x.s === para).sort((x, y) => fe(y) - fe(x))[0];
  if (!r) return false;
  for (const s of de) {
    const sai = L.on.filter(id => L.ini.includes(id) && id !== L.gol && papel(G, L, id) === s).sort((x, y) => fe(G.P[x]) - fe(G.P[y]))[0];
    if (sai != null && c[s] > MINIMO[s] && trocar(G, P, l, sai, r.id, m)) { L.tat = (L.tat || 0) + 1; return true; }
  }
  return false;
}
export function subsIA(G, P, l, m) {
  const L = P.L[l], dif = l === "h" ? P.gh - P.ga : P.ga - P.gh;
  // conforme o placar (até 2 vezes por jogo): perdendo a partir dos 65', sai um defensor ou meia e entra um atacante;
  // ganhando por um gol a partir dos 78', sai um atacante (ou meia) e entra um defensor
  if ((L.tat || 0) < 2 && podeTrocar(P, l, m)) {
    if (m >= 65 && dif < 0) mudarFormacao(G, P, l, m, ["D", "M"], "A");
    else if (m >= 78 && dif === 1) mudarFormacao(G, P, l, m, ["A", "M"], "D");
  }
  for (let n = rng() < 0.5 ? 2 : 1; n > 0 && podeTrocar(P, l, m); n--) {
    const b = banco(G, P, l); let melhor = null;
    for (const id of L.on) {
      if (!L.ini.includes(id)) continue;  // quem entrou durante o jogo não sai de novo (só por lesão)
      const p = G.P[id]; if (papel(G, L, id) === "G") continue;  // goleiro (ou o improvisado no gol) fica
      const r = b.filter(x => x.s === p.s).sort((x, y) => fe(y) - fe(x))[0]; if (!r) continue;
      const ganho = fe(r) - fe(p) * rendeFolego(L.en, id) + (P.am.includes(id) ? 4 : 0);  // cansado vale menos
      if (!melhor || ganho > melhor[0]) melhor = [ganho, id, r.id];
    }
    if (!melhor || melhor[0] < -4) break;
    trocar(G, P, l, melhor[1], melhor[2], m);
  }
}
// força do momento: cada jogador a menos (expulso ou lesionado sem troca) tira 22% do ataque e 13% da defesa:
// o time com 10 faz ~55% menos gols por minuto e o adversário, ~60% mais. A conta usa as 11
// vagas: quem está em campo e, no lugar de quem saiu sem reposição, quem ocupava a vaga (se foi o
// goleiro, o jogador de linha que deu lugar ao goleiro reserva ou que foi para o gol)
export function idxLado(G, L) {
  const gol = L.on.includes(L.gol) ? L.gol : null, f = L.fora.length;
  const base = indices(G, L.on.filter(id => id !== gol).concat(L.fora.map(x => x[2] ?? x[0])), gol, L.en);
  if (!f) return base;
  const semGol = !temGoleiro(G, L);
  return {att: base.att * Math.pow(1 - MOT.penAtq, f), def: base.def * Math.pow(1 - MOT.penDef, f) * (semGol ? 0.85 : 1)};
}
