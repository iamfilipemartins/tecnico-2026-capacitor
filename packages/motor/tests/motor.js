// Funções do motor usadas pelos testes, e um "jogador automático" que aperta Jogar até o fim da temporada, sem a tela:
// cada partida é simulada de uma vez (como o botão de pular para o fim).
export function passo(M, G) {
  if (G.fase === "liga") {
    if (M.copaPendente(G) && !M.naCopa(G)) M.jogarCopa(G);
    if (M.copaPendente(G)) { M.iniciarCopa(G); M.rodarAte(G, 90, false); M.concluirCopa(G, true); }
    else { M.iniciarRodada(G); M.rodarAte(G, 90, false); M.concluirRodada(G); }
  } else if (G.fase === "playoff") { M.iniciarPerna(G); M.rodarAte(G, 90, false); M.concluirPerna(G, !M.envolvidoPlayoff(G)); }
  else if (G.fase === "final") { M.iniciarCopa(G); M.rodarAte(G, 90, false); M.concluirCopa(G, true); }
  else if (G.fase === "mercado") { if (G.merc.dia < G.merc.dias) M.avancarDia(G); else M.iniciarTemporada(G); }
  else M.entressafra(G);
  G.esc = G.esc.filter(id => M.disp(G.P[id]));
  if (G.esc.length < 11) G.esc = M.escalarAuto(G, G.clube, G.form, G.esc);
}
export const NOMES_MOTOR = ["novoJogo", "compactar", "descompactar", "copaPendente", "naCopa", "jogarCopa", "iniciarCopa", "rodarAte", "concluirCopa",
  "iniciarRodada", "concluirRodada", "iniciarPerna", "concluirPerna", "envolvidoPlayoff", "avancarDia", "iniciarTemporada", "entressafra",
  "disp", "escalarAuto", "classificacao", "lerBase"];

// o motor novo (módulos de src/), com G e BASE do estado compartilhado
export async function motorNovo() {
  const mods = await Promise.all(["../src/estado.ts", "../src/data/base.ts", "../src/engine/nucleo.ts", "../src/engine/rodada.ts", "../src/engine/tabela.ts",
    "../src/engine/temporada.ts", "../src/engine/copa.ts", "../src/engine/pretemporada.ts", "../src/engine/entressafra.ts", "../src/save/compactar.ts"].map(m => import(m)));
  const M = Object.assign({}, ...mods);
  const est = mods[0];
  return {...M, get G() { return est.G; }, set G(v) { est.setG(v); }, get BASE() { return est.BASE; }};
}
