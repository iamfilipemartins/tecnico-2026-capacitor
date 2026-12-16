// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CLUBES_TXT} from "@dados";

// (CLUBES_TXT: vem do conjunto de dados, em src/data)
export const CLUBES = Object.fromEntries(CLUBES_TXT.split("\n").map(l => { const [s, n, d, c1, c2] = l.split(","); return [s, {s, n, d, c1, c2}]; }));
// posição mostrada: a mesma para todos os clubes, pelo setor (alguns elencos vinham com ZG, LD, VOL, MEI, PE, PD...)
export const POS_STD = {G: "G", D: "DEF", M: "MC", A: "ATA"};
// características: lista sem limite ("Fin/Pas/Dri"); aceita também o formato antigo, com duas colunas
export const habDe = (...xs) => [...new Set(xs.filter(Boolean).join("/").split("/").map(x => x.trim()).filter(Boolean))];
export const temHab = (p, h) => !!p.hab?.includes(h);
export function lerBase(txt) {
  return txt.trim().split("\n").map(l => {
    const [c, n, num, pos, s, i, f, pot, c1, c2] = l.split(";");
    return {c, n, num, pos: POS_STD[s] || pos, s, i: i === "" ? null : +i, f: +f, pot: +pot, hab: habDe(c1, c2)};
  }).filter(p => CLUBES[p.c] && "GDMA".includes(p.s) && p.f > 0);
}
