// A ideia de quem está com a bola: a jogada que o time tenta a partir dali. Sem ela, cada passe seria escolhido do zero. Cada uma diz para quem a
// bola vai, para quem ela segue depois e quem corre, e para onde. É só uma preferência: se o caminho fecha, jogadas.ts a larga e escolhe
// outro passe. Quais o time mais tenta depende da estratégia dele (estilo.ts).
import type {Estilo} from "./estilo.ts";

/** sair jogando por um meia que vem buscar; tocar e receber na frente; o lateral passar por fora de quem tem a bola; tirá-la do lado cheio; o
 *  atacante segurar de costas e devolver para quem chega de frente; e a bola nas costas da defesa */
export type TipoDeIdeia = "saida" | "tabela" | "ultrapassagem" | "virada" | "pivo" | "costas";
interface EmCampo {x: number; z: number; s: string}
/** com: quem está com a bola (ou vai recebê-la); para: quem recebe dele; depois: quem recebe em seguida; corre: quem corre, e para onde; vem: quem
 *  vem ao encontro dela; ate: até quando vale (s) */
export interface Ideia<T> {tipo: TipoDeIdeia; com: T; para: T; depois: T | null; corre: {quem: T; x: number; z: number} | null; vem: T | null; ate: number}
export interface Olhar<T extends EmCampo> {
  g: T; meus: readonly T[]; deles: readonly T[]; estilo: Estilo; t: number;
  /** a frente do time (1 ou -1), o avanço de um ponto (0 a 100) e a linha do impedimento, também em avanço */
  f: number; avanco(x: number): number; linha: number;
  /** o meio e a largura do campo, e o sorteio */
  meio: number; larg: number; sorte(): number;
}

/** a que distância do caminho de (ax, az) até (bx, bz) está o adversário mais perto dele */
export const caminho = (deles: readonly EmCampo[], ax: number, az: number, bx: number, bz: number): number => {
  const n = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / n, uz = (bz - az) / n; let m = 9; for (const o of deles) { const k = (o.x - ax) * ux + (o.z - az) * uz; if (k > 1.2 && k < n - 0.8) m = Math.min(m, Math.abs((o.x - ax) * uz - (o.z - az) * ux)); } return m;
};

/** o que dá para tentar daqui; null: nada em especial, só tocar para o mais livre */
export function novaIdeia<T extends EmCampo>(q: Olhar<T>): Ideia<T> | null {
  const {g, meus, deles, f, avanco, meio, larg, t} = q, u = avanco(g.x), L = Math.sign(g.z - meio) || 1, lado = Math.abs(g.z - meio), pesos = q.estilo.ideias; let melhor: Ideia<T> | null = null, nota = 0.45;
  const livre = (x: number, z: number) => Math.min(9, ...deles.map(o => Math.hypot(o.x - x, o.z - z))), longe = (r: EmCampo) => Math.hypot(r.x - g.x, r.z - g.z), aberto = (r: EmCampo) => caminho(deles, g.x, g.z, r.x, r.z);
  const tenta = (tipo: TipoDeIdeia, vale: number, para: T, depois: T | null, corre: Ideia<T>["corre"], vem: T | null, dura: number) => { const n = pesos[tipo] * vale * (0.55 + 0.9 * q.sorte()); if (n > nota) { nota = n; melhor = {tipo, com: g, para, depois, corre, vem, ate: t + dura}; } };
  for (const r of meus) {
    if (r === g || r.s === "G") continue; const n = longe(r), ur = avanco(r.x), l = livre(r.x, r.z); if (ur > q.linha + 0.4) continue;
    // a tabela: o companheiro perto devolve de primeira, e quem tocou já passou pelo marcador
    if (g.s !== "G" && u > 34 && u < 84 && n > 5.5 && n < 15 && ur > u - 3 && l > 2 && aberto(r) > 1.3) { const x = g.x + f * Math.min(11, Math.max(4, q.linha - 0.8 - u)), z = g.z + Math.sign(g.z - r.z) * 1.2; if (avanco(x) > u + 3.5 && Math.abs(z - meio) < larg / 2 - 2.5 && livre(x, z) > 1.8) tenta("tabela", 0.75 + 0.05 * livre(x, z), r, g, {quem: g, x, z}, null, 2.6); }
    // o pivô: o atacante vem buscar, de costas, e devolve para um meia que chega de frente
    if (r.s === "A" && g.s !== "A" && g.s !== "G" && u > 26 && u < 72 && n > 10 && n < 27 && ur > u + 8 && aberto(r) > 1.6) for (const m of meus) if (m.s === "M" && m !== g) { const um = avanco(m.x); if (Math.hypot(m.x - r.x, m.z - r.z) > 15 || um > ur + 1 || um < ur - 15) continue; const x = r.x - f * 5, z = r.z + (m.z > r.z ? 4.5 : -4.5); tenta("pivo", 0.8 + 0.04 * livre(x, z), r, m, {quem: m, x, z}, r, 2.8); }
    // a ultrapassagem: o lateral (ou o meia aberto) passa por fora, e a bola sai na frente dele
    if (r.s !== "A" && g.s !== "G" && u > 40 && u < 84 && lado > 5 && lado < larg / 2 - 6 && (r.z - meio) * L > lado - 5 && ur < u + 5 && ur > u - 20 && n < 22) { const x = g.x + f * Math.min(13, 93 - u), z = meio + L * (larg / 2 - 4); tenta("ultrapassagem", 0.7 + 0.06 * livre(x, z), r, null, {quem: r, x, z}, null, 3.2); }
    // a bola nas costas da defesa, com campo atrás dela
    if (r.s === "A" && g.s !== "G" && u > 34 && ur > u + 6 && q.linha < 82 && n > 9 && n < 42) tenta("costas", 0.5 + 0.012 * (88 - q.linha), r, null, {quem: r, x: r.x + f * 14, z: r.z + (meio - r.z) * 0.15}, null, 1.7);
    // a virada: por um companheiro no meio do caminho, até quem está sozinho do outro lado
    if (g.s !== "G" && u > 22 && u < 74 && lado > 8 && (r.z - meio) * L < -9 && l > 5) { const cheio = deles.filter(o => Math.hypot(o.x - g.x, o.z - g.z) < 17).length; if (cheio >= 4) for (const m of meus) if (m !== g && m !== r && m.s !== "G" && (m.z - meio) * L < lado - 5 && (m.z - meio) * L > (r.z - meio) * L + 6) { const nm = longe(m); if (nm > 6 && nm < 21 && livre(m.x, m.z) > 2.6 && aberto(m) > 1.5 && caminho(deles, m.x, m.z, r.x, r.z) > 1.2) tenta("virada", 0.55 + 0.08 * cheio, m, r, {quem: r, x: r.x + f * 5, z: r.z}, null, 4); } }
    // a saída de bola: um zagueiro solto ou o meia que vem buscar, e daí para a frente
    if (u < 38 && (g.s === "G" || g.s === "D") && r.s !== "A" && n > 7 && n < 27 && l > 4 && aberto(r) > 1.8) for (const m of meus) if (m.s === "M" && m !== g && m !== r && avanco(m.x) > ur + 4 && Math.hypot(m.x - r.x, m.z - r.z) < 24) tenta("saida", 0.55 + 0.05 * l + (ur > u ? 0.15 : 0), r, m, null, m, 4);
  }
  return melhor;
}
