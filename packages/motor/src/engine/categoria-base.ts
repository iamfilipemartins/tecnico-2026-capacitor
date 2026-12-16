// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {NOMES} from "@dados";
import {MOT, doClube, mudouElenco, rng} from "./nucleo.ts";
import {BASE_C, ECO, LIVRE, anoBase, elencoDe, porte, r5, salMercado} from "./mercado.ts";
import {salTxt} from "./propostas.ts";
import {nivelInv} from "./financas.ts";
import {tirarDoTime} from "./emprestimos.ts";
import type {Jogador, Jogo, Prospecto, Resposta, Setor} from "../tipos.ts";

// ---------- categoria de base ----------
export const NOMES_B = ["Gabriel", "Lucas", "Matheus", "Pedro", "João", "Rafael", "Gustavo", "Vinícius", "Caio", "Thiago", "Enzo", "Davi", "Kauã", "Ryan", "Breno", "Arthur", "Igor", "Luan", "Diego", "Wesley", "Yuri", "Erick", "Murilo", "Henrique", "Samuel", "Nicolas", "Felipe", "Bruno", "Leonardo", "Otávio", "Kaique", "Alisson", "Jhonatan", "Danilo", "Renan", "Cauã", "Heitor", "Miguel", "Bernardo", "Ítalo"];
export const SOBRENOMES_B = ["Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Costa", "Rodrigues", "Almeida", "Nascimento", "Araújo", "Ribeiro", "Carvalho", "Gomes", "Martins", "Rocha", "Barbosa", "Moreira", "Freitas", "Cardoso", "Teixeira", "Correia", "Mendes", "Batista", "Vieira", "Monteiro", "Pinto", "Moraes", "Campos", "Ramos", "Farias", "Nogueira", "Prado", "Siqueira", "Tavares", "Brandão"];
// apelidos dos jovens da base: vêm do conjunto de dados (a base fictícia não usa apelidos de jogadores conhecidos)
export const APELIDOS_B = NOMES.apelidosBase;
export const umDe = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
// um jovem da base (16 a 18 anos): força de 44 a 58 (um pouco mais em clube de torcida grande) e potencial de 10 a 28 acima;
// às vezes, uma joia (10 a mais)
export function novoProspecto(G: Jogo): Prospecto {
  const nb = nivelInv(G, G.clube, "base"), s = umDe<Setor>(["G", "D", "D", "D", "M", "M", "M", "A", "A", "A"]), idade = 16 + Math.floor(rng() * 3), bonus = (porte(G.clube) - 3) * 0.8 + 1.5 * nb;
  const ce = Math.round(44 + rng() * 14 + bonus), joia = rng() < 0.08 + 0.02 * nb, pot = Math.min(MOT.tetoPot, Math.round(ce + 10 + rng() * 18 + 1.5 * nb + (joia ? 10 : 0)));
  const usados = new Set(doClube(G, G.clube).map(p => p.n).concat((G.base || []).map(b => b.rid != null ? G.P[b.rid]?.n : b.n)));
  let n: string; do n = rng() < 0.2 ? umDe(APELIDOS_B) : `${umDe(NOMES_B)} ${umDe(SOBRENOMES_B)}`; while (usados.has(n) && rng() < 0.95);
  const hb = {G: ["Ref"], D: ["Cab", "Col", "Pas"], M: ["Pas", "Dri"], A: ["Fin", "Dri", "Cab"]}[s];
  return {n, pos: {G: "G", D: "DEF", M: "MC", A: "ATA"}[s], s, i: idade - (anoBase(G) - 2026), f: ce, pot, hab: rng() < 0.3 ? [umDe(hb)] : [], ...(joia ? {joia: 1} : {})};
}
// quem renasceu no seu time vai para a base: sai do elenco, sem contrato nem salário, até ser promovido ou liberado
export function paraBase(G: Jogo, p: Jogador): void {
  if (p.c === G.clube) tirarDoTime(G, p);
  p.ep = null; p.c = BASE_C; mudouElenco(); p.ct = null; p.sal = 0; p.am = 0; p.sus = 0; p.kac = 0; p.ksus = 0; p.les = 0; p.lv = 0; p.dg = 0;
  G.ofertas = (G.ofertas || []).filter(o => o.id !== p.id); G.neg = (G.neg || []).filter(x => x.id !== p.id); if (G.lst) G.lst = G.lst.filter(id => id !== p.id);
  (G.base ||= []).push({rid: p.id, ren: G.temp});
}
export const soltarBase = (G: Jogo, p: Jogador | undefined): void => { if (p?.c === BASE_C) { p.c = LIVRE; mudouElenco(); p.ct = null; p.sal = 0; } };
// 2 a 4 jovens por temporada; quem não foi promovido até a pré-temporada seguinte é liberado (os que acabaram de renascer
// no seu time ficam para esta pré-temporada; trocando de clube, todos saem)
export function novaBase(G: Jogo, tudo?: boolean): void {
  const ficam = tudo ? [] : (G.base || []).filter(b => b.rid != null && b.ren === G.temp && G.P[b.rid]?.c === BASE_C);
  for (const b of G.base || []) if (b.rid != null && !ficam.includes(b)) soltarBase(G, G.P[b.rid]);
  const n = 2 + Math.floor(rng() * 3) + (nivelInv(G, G.clube, "base") >= 3 ? 1 : 0); G.base = [...ficam]; for (let k = 0; k < n; k++) G.base.push(novoProspecto(G));
}
// promover: vira jogador do elenco, com contrato de 3 temporadas e salário de jovem (80% do de mercado)
export function promoverBase(G: Jogo, k: number): Resposta {
  const b = G.base?.[k]; if (!b) return {erro: "Esse jovem não está mais na base."};
  if (elencoDe(G, G.clube).length >= ECO.max) return {erro: `Seu elenco já tem ${ECO.max} jogadores.`};
  if (b.rid != null) {  // renasceu no clube: já é um jogador do jogo, só volta ao elenco
    const p = G.P[b.rid]; if (p?.c !== BASE_C) { G.base.splice(k, 1); return {erro: "Esse jovem não está mais na base."}; }
    p.c = G.clube; mudouElenco(); p.ct = anoBase(G) + 2; p.sal = Math.max(10, r5(salMercado(G, p) * 0.8)); G.base.splice(k, 1);
    return {ok: true, msg: `${p.n} subiu da base: contrato até ${p.ct}, salário de ${salTxt(p.sal)}.`};
  }
  G.nb ??= G.P.length;  // daqui em diante, jogadores novos (fora da base de dados) vão para o jogo salvo por inteiro
  const {joia, ...d} = b, p = {...d, num: "", c: G.clube, id: G.P.length, oc: G.clube, on: b.n, ce: b.f, fx: b.f, mx: b.f, am: 0, sus: 0, les: 0, g: 0, j: 0, ca: 0, cv: 0, as: 0, dg: 0, ep: null} as Jogador;  // contrato e salário logo abaixo
  p.ct = anoBase(G) + 2; p.sal = Math.max(10, r5(salMercado(G, p) * 0.8));
  G.P.push(p); mudouElenco(); G.base.splice(k, 1);
  return {ok: true, msg: `${p.n} subiu da base: contrato até ${p.ct}, salário de ${salTxt(p.sal)}.`};
}
export function liberarBase(G: Jogo, k: number): Resposta {
  const b = G.base?.[k]; if (!b) return {erro: "Esse jovem não está mais na base."};
  G.base.splice(k, 1);
  if (b.rid != null) { const p = G.P[b.rid]; soltarBase(G, p); return {ok: true, msg: `${p.n} foi liberado da base e está sem clube.`}; }
  return {ok: true, msg: `${b.n} foi liberado da base.`};
}
