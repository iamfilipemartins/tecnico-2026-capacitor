// Nomes que não podem aparecer no jogo: clubes, estádios, clássicos, competições e jogadores reais.
// O repositório guarda só os hashes (nomes-proibidos.json), não os nomes: a conferência quebra o texto em palavras e
// compara o hash de cada sequência de 1 a `max` palavras com a lista.
import fs from "node:fs";
import crypto from "node:crypto";

const LISTA = JSON.parse(fs.readFileSync(new URL("./nomes-proibidos.json", import.meta.url), "utf8"));
const HASHES = new Set(LISTA.hashes);

export const palavras = t => t.normalize("NFC").match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || [];
export const hashDe = ws => crypto.createHash("sha256").update("t26:" + ws.join(" ")).digest("hex").slice(0, 16);

// devolve as sequências de palavras do texto que batem com um nome proibido
export function procurar(texto) {
  const w = palavras(texto), achados = new Set();
  for (let i = 0; i < w.length; i++)
    for (let n = 1; n <= LISTA.max && i + n <= w.length; n++) {
      const g = w.slice(i, i + n);
      if (HASHES.has(hashDe(g))) achados.add(g.join(" "));
    }
  return [...achados];
}
