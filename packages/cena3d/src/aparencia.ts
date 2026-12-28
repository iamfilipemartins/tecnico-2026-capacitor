// A aparência de cada jogador: a que a base diz (APARENCIA, em docs/DADOS.md) e, no que ela não disser, um sorteio pelo número
// dele, sempre o mesmo, sem relação com ninguém de verdade. São características (a pele, o cabelo, a barba, a altura e o
// porte), não o rosto de alguém.

/** os tons de pele, do mais claro ao mais escuro */
export const PELES = ["#f6d3b8", "#f0c5a2", "#e0ac82", "#d59d70", "#c98e62", "#a86f47", "#935d3a", "#7f4f31", "#5c3825", "#452a1d"] as const;
/** os cabelos, com a letra de cada um no código da base */
export const CABELOS = {z: "careca", r: "raspado", c: "curto", d: "disfarcado", t: "topete", x: "crespo", k: "cachos", b: "black", n: "trancas", e: "dreads", l: "comprido", q: "coque", m: "moicano"} as const;
export type Cabelo = typeof CABELOS[keyof typeof CABELOS];
/** as cores do cabelo: preto, castanho-escuro, castanho, castanho-claro, loiro, descolorido, ruivo e grisalho */
export const TINTAS = {p: "#16110e", s: "#221813", c: "#3b2617", m: "#5e3d22", l: "#a47a43", d: "#dcc48c", r: "#7d3a1c", g: "#85817c"} as const;
/** as barbas, na ordem do número no código da base */
export const BARBAS = ["sem", "rala", "bigode", "cavanhaque", "cheia"] as const;
export type Barba = typeof BARBAS[number];
export type Porte = "magro" | "medio" | "forte";
export interface Aparencia {pele: string; cabelo: Cabelo; corCabelo: string; barba: Barba; corBarba: string; /** a faixa que segura o cabelo */ faixa: boolean; chuteira: string; /** 1: 1,82 m */ altura: number; porte: Porte}

const CHUTEIRAS = ["#15161a", "#f4f4f4", "#e8482c", "#2fb7e8", "#d8f23a"], TONS = [1, 2, 4, 5, 7, 8], CASTANHOS = ["p", "s", "c", "m", "l"] as const;
/** a aparência sorteada pelo número do jogador (sempre a mesma) */
export function aparenciaDe(n: number): Aparencia {
  let s = Math.imul(n + 77, 2654435761) >>> 0;
  const r = () => { s = (Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9) >>> 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, de = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const p = Math.floor(r() * TONS.length);
  const cabelo = p > 2 ? de(["curto", "raspado", "crespo", "topete", "careca", "raspado"] as const) : de(["curto", "topete", "raspado", "comprido", "curto", "topete"] as const), cor = TINTAS[p > 2 ? CASTANHOS[Math.floor(r() * 2)] : de(CASTANHOS)];
  return {pele: PELES[TONS[p]], cabelo, corCabelo: cor, barba: r() < 0.35 ? (n % 2 ? "rala" : "cheia") : "sem", corBarba: cor, faixa: false, chuteira: de(CHUTEIRAS), altura: 0.97 + r() * 0.07, porte: "medio"};
}
// o código: "6dp4" (o tom da pele, o cabelo, a cor dele e a barba), "f" se usa faixa, a altura em cm e "-" (magro) ou "+" (forte);
// cada parte é opcional, na ordem
const CODIGO = /^(?:(\d)([a-z])([a-z])(\d)(f)?)?(\d{3})?([-+])?$/;
/** a altura no jogo: a de verdade, sem os extremos, para os movimentos valerem para todos */
const MENOR = 1.63, MAIOR = 2;
/** a aparência do jogador n. codigo: o que a base diz dele (null: nada); o que faltar é sorteado */
export function aparenciaCom(n: number, codigo?: string | null): Aparencia {
  const a = aparenciaDe(n), m = codigo ? CODIGO.exec(codigo) : null; if (!m) return a;
  const [, pele, cab, tinta, barba, faixa, cm, porte] = m, cabelo = CABELOS[cab as keyof typeof CABELOS], cor = TINTAS[tinta as keyof typeof TINTAS];
  // o cabelo descolorido não vem com a barba da mesma cor
  if (pele && cabelo && cor && BARBAS[+barba]) Object.assign(a, {pele: PELES[+pele], cabelo, corCabelo: cor, barba: BARBAS[+barba], corBarba: tinta === "d" ? TINTAS.s : cor, faixa: !!faixa});
  if (cm) a.altura = Math.max(MENOR, Math.min(MAIOR, +cm / 100)) / 1.82;
  if (porte) a.porte = porte === "+" ? "forte" : "magro";
  return a;
}
