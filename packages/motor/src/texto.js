// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CLUBES} from "./data/base.js";

export const esc = t => String(t ?? "").replace(/[&<>"']/g, ch => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[ch]));
export const lum = h => { const n = parseInt((h || "#000000").slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
export const txt = h => lum(h) > .45 ? "#111" : "#fff";
export const nomeC = s => CLUBES[s]?.n || (s === "LIV" ? "sem clube" : s === "BAS" ? "categoria de base" : s);
