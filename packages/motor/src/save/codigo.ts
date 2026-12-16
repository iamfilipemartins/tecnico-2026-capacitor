// O jogo salvo para levar a outro aparelho e para o banco da conta: arquivo .json, código (T26Z: compactado, T26J: sem
// compactação) e pacote compactado. Sem plataforma: gzip com fflate (o React Native não tem CompressionStream) e base64
// próprio (sem btoa/atob). Os bytes são gzip comum, então os códigos de versões antigas (CompressionStream) continuam
// abrindo, e os novos abrem nelas.
import {gunzipSync, gzipSync, strFromU8, strToU8} from "fflate";

/** O jogo compactado (save/compactar.ts) e a base, quando é uma base própria (importada em CSV). */
export interface PacoteJogo {
  v?: number;
  meta: string;
  jog: string;
  /** base própria, uma linha por jogador; vazio na base do jogo */
  base?: string;
}

/** O arquivo .json do jogo: o pacote e um resumo para quem abre o arquivo. */
export interface ArquivoJogo extends PacoteJogo {
  /** nome do jogo (não é conferido ao abrir: arquivos de outras versões abrem igual) */
  app: string;
  carreira: string;
  clube: string;
  temporada: number;
  t: number;
}

/** Por que um texto não abriu como jogo salvo. A tela transforma isso em mensagem. */
export type MotivoCodigo = "vazio" | "nao-e-jogo" | "cortado" | "corrompido";
export class ErroCodigo extends Error {
  readonly motivo: MotivoCodigo;
  constructor(motivo: MotivoCodigo) { super(motivo); this.name = "ErroCodigo"; this.motivo = motivo; }
}

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const VALOR = new Int16Array(128).fill(-1);
for (let i = 0; i < LETRAS.length; i++) VALOR[LETRAS.charCodeAt(i)] = i;

/** bytes → base64 (com "=" no fim, como o btoa) */
export function paraB64(u8: Uint8Array): string {
  let s = "";
  for (let i = 0; i < u8.length; i += 3) {
    const a = u8[i]!, b = u8[i + 1], c = u8[i + 2], n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    s += LETRAS[n >> 18 & 63]! + LETRAS[n >> 12 & 63]! + (b === undefined ? "=" : LETRAS[n >> 6 & 63]!) + (c === undefined ? "=" : LETRAS[n & 63]!);
  }
  return s;
}

/** base64 → bytes. Ignora espaços e quebras de linha; erro em caractere inválido ou tamanho impossível (como o atob). */
export function deB64(t: string): Uint8Array {
  const s = t.replace(/\s+/g, "").replace(/=+$/, "");
  if (s.length % 4 === 1) throw new Error("base64 inválido");
  const out = new Uint8Array(Math.floor(s.length * 3 / 4));
  let n = 0, bits = 0, o = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i), v = c < 128 ? VALOR[c]! : -1;
    if (v < 0) throw new Error("base64 inválido");
    n = (n << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = (n >> bits) & 255; }
  }
  return out;
}

export const gzip = (texto: string): Uint8Array => gzipSync(strToU8(texto));
export const gunzip = (u8: Uint8Array): string => strFromU8(gunzipSync(u8));

/** Código para colar em outro aparelho: "T26Z:" + gzip em base64 do pacote. */
export const codigoDe = (p: PacoteJogo): string => "T26Z:" + paraB64(gzip(JSON.stringify(p)));

/** Lê o arquivo do jogo (.json) ou um código (T26Z: ou T26J:). Erros: ErroCodigo, com o motivo. */
export function lerTextoJogo(txt: unknown): PacoteJogo {
  const t = String(txt || "").replace(/^﻿/, "").trim(), tipo = t.slice(0, 5);
  let json: string;
  if (t.startsWith("{")) json = t;
  else if (tipo === "T26Z:") { try { json = gunzip(deB64(t.slice(5))); } catch { throw new ErroCodigo("cortado"); } }
  else if (tipo === "T26J:") { try { json = strFromU8(deB64(t.slice(5))); } catch { throw new ErroCodigo("cortado"); } }
  else throw new ErroCodigo(t ? "nao-e-jogo" : "vazio");
  let o: unknown;
  try { o = JSON.parse(json); } catch { throw new ErroCodigo(t.startsWith("{") ? "corrompido" : "cortado"); }
  if (!o || typeof o !== "object" || typeof (o as PacoteJogo).meta !== "string" || typeof (o as PacoteJogo).jog !== "string") throw new ErroCodigo("nao-e-jogo");
  return o as PacoteJogo;
}

/** Pacote para o banco da conta: JSON compactado (z: 1) em base64. */
export const pacoteCompactado = (dados: unknown): {z: 0 | 1; d: string} => ({z: 1, d: paraB64(gzip(JSON.stringify(dados)))});
/** Abre o pacote do banco (z: 1 compactado, z: 0 só base64). */
export const abrirPacoteCompactado = (z: number, d: string): unknown => JSON.parse(z ? gunzip(deB64(d)) : strFromU8(deB64(d)));
