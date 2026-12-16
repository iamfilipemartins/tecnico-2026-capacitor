// O jogo salvo para levar a outro aparelho (save/codigo.ts): códigos e arquivos de versões antigas continuam abrindo,
// e os novos abrem nelas (gzip comum).
import {describe, expect, test} from "vitest";
import {ErroCodigo, abrirPacoteCompactado, codigoDe, deB64, lerTextoJogo, pacoteCompactado, paraB64} from "../../src/save/codigo.ts";

const PACOTE = {v: 1, meta: JSON.stringify({clube: "TEM", temp: 2026, nome: "Ítalo Çãé"}), jog: "[[1,2,3]]", base: ""};
// como as versões anteriores faziam (CompressionStream, btoa)
const gzipAntigo = async bytes => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
const gunzipAntigo = async u8 => new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
const b64Antigo = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64Antigo = t => Uint8Array.from(atob(t.replace(/\s+/g, "")), c => c.charCodeAt(0));

describe("base64", () => {
  test("igual ao btoa/atob para todos os tamanhos", () => {
    for (let n = 0; n < 70; n++) {
      const u8 = Uint8Array.from({length: n}, (_, i) => (i * 37 + n * 11) & 255);
      expect(paraB64(u8)).toBe(b64Antigo(u8));
      expect([...deB64(b64Antigo(u8))]).toEqual([...u8]);
    }
    expect([...deB64("SGVs\nbG8=  ")]).toEqual([...new TextEncoder().encode("Hello")]);
  });
  test("caractere inválido dá erro", () => expect(() => deB64("ab$d")).toThrow());
});

describe("código e arquivo do jogo", () => {
  test("código novo abre aqui e nas versões antigas", async () => {
    const c = codigoDe(PACOTE);
    expect(c.startsWith("T26Z:")).toBe(true);
    expect(lerTextoJogo(c)).toEqual(PACOTE);
    expect(JSON.parse(await gunzipAntigo(unb64Antigo(c.slice(5))))).toEqual(PACOTE);
  });
  test("códigos das versões antigas (T26Z e T26J) e arquivo .json abrem", async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(PACOTE));
    expect(lerTextoJogo("T26Z:" + b64Antigo(await gzipAntigo(bytes)))).toEqual(PACOTE);
    expect(lerTextoJogo("T26J:" + b64Antigo(bytes))).toEqual(PACOTE);
    const arquivo = {app: "Tecnico 2026", carreira: "TEM-ABCD", clube: "TEM", temporada: 2026, t: 1, ...PACOTE};
    expect(lerTextoJogo("﻿  " + JSON.stringify(arquivo) + "\n")).toMatchObject(PACOTE);
  });
  test("motivos de erro", () => {
    const motivo = t => { try { lerTextoJogo(t); } catch (e) { expect(e).toBeInstanceOf(ErroCodigo); return e.motivo; } return null; };
    expect(motivo("")).toBe("vazio");
    expect(motivo("bom dia")).toBe("nao-e-jogo");
    expect(motivo('{"a": 1}')).toBe("nao-e-jogo");
    expect(motivo('{"meta": "x", "jog":')).toBe("corrompido");
    const c = codigoDe(PACOTE);
    expect(motivo(c.slice(0, c.length - 12))).toBe("cortado");
    expect(motivo("T26J:" + "e30".slice(0, 2))).toBe("cortado");
  });
  test("pacote do banco da conta: novo e antigo", async () => {
    const p = pacoteCompactado(PACOTE);
    expect(p.z).toBe(1);
    expect(abrirPacoteCompactado(p.z, p.d)).toEqual(PACOTE);
    expect(JSON.parse(await gunzipAntigo(unb64Antigo(p.d)))).toEqual(PACOTE);
    const bytes = new TextEncoder().encode(JSON.stringify(PACOTE));
    expect(abrirPacoteCompactado(1, b64Antigo(await gzipAntigo(bytes)))).toEqual(PACOTE);
    expect(abrirPacoteCompactado(0, b64Antigo(bytes))).toEqual(PACOTE);
  });
});
