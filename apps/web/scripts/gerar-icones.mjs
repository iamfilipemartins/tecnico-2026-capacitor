// Desenha o ícone e a tela de abertura (assets/*.png) a partir de SVG, com o Chromium do Playwright.
// TITULO="Outro nome" troca o nome escrito na tela de abertura; PASTA=outra/pasta grava em outro lugar.
// Depois: npx @capacitor/assets generate  (gera todos os tamanhos para Android e iOS)
import {chromium} from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";

const TITULO = (process.env.TITULO || "Técnico 2026").toUpperCase().replace(/[<&]/g, ""), PASTA = process.env.PASTA || "assets";
fs.mkdirSync(PASTA, {recursive: true});
const VERDE = "#165630", FAIXA = "#1d6a3b", LINHA = "rgba(255,255,255,.55)", ESCURO = "#16301f";
const fonte = fs.readFileSync(path.join(path.dirname(createRequire(import.meta.url).resolve("@fontsource-variable/big-shoulders-display/package.json")), "files/big-shoulders-display-latin-wght-normal.woff2")).toString("base64");
const bola = (cx, cy, r) => `<g transform="translate(${cx - r} ${cy - r}) scale(${r / 10.6})"><circle cx="12" cy="12" r="10" fill="#fff" stroke="${ESCURO}" stroke-width="1.2"/>
  <path d="M12 7.2l4.57 3.32-1.75 5.36H9.18l-1.75-5.36Z" fill="${ESCURO}"/>
  <path d="M12 7.2V2.2M16.57 10.52l4.7-1.6M14.82 15.88l2.9 4M9.18 15.88l-2.9 4M7.43 10.52l-4.7-1.6" stroke="${ESCURO}" stroke-width="1.2" fill="none"/></g>`;
// gramado com faixas e o círculo central
const campo = (w, h) => {
  const n = 8, f = [];
  for (let i = 0; i < n; i += 2) f.push(`<rect x="0" y="${(i * h) / n}" width="${w}" height="${h / n}" fill="${FAIXA}"/>`);
  const r = Math.min(w, h) * 0.3, e = Math.min(w, h) * 0.012;
  return `<rect width="${w}" height="${h}" fill="${VERDE}"/>${f.join("")}
    <line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="${LINHA}" stroke-width="${e}"/>
    <circle cx="${w / 2}" cy="${h / 2}" r="${r}" fill="none" stroke="${LINHA}" stroke-width="${e}"/>`;
};
const svg = (w, h, corpo) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${corpo}</svg>`;
const titulo = (w, y, t) => `<text x="${w / 2}" y="${y}" text-anchor="middle" font-family="BSD" font-weight="800" font-size="${t}" fill="#fff" letter-spacing="2">${TITULO}</text>`;

const arquivos = {
  "icon-only.png": [1024, 1024, campo(1024, 1024) + bola(512, 512, 250)],
  "icon-background.png": [1024, 1024, campo(1024, 1024)],
  "icon-foreground.png": [1024, 1024, bola(512, 512, 190)],   // dentro da área segura do ícone adaptativo do Android
  "splash.png": [2732, 2732, campo(2732, 2732) + bola(1366, 1250, 260) + titulo(2732, 1700, 190)],
  "splash-dark.png": [2732, 2732, campo(2732, 2732) + bola(1366, 1250, 260) + titulo(2732, 1700, 190)]
};
const b = await chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? {executablePath: "/opt/pw-browsers/chromium"} : {});
const p = await b.newPage();
for (const [nome, [w, h, corpo]] of Object.entries(arquivos)) {
  await p.setViewportSize({width: w, height: h});
  await p.setContent(`<style>@font-face{font-family:BSD;src:url(data:font/woff2;base64,${fonte})}html,body{margin:0;background:transparent}</style>${svg(w, h, corpo)}`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({path: `${PASTA}/${nome}`, omitBackground: true});
  console.log(`${PASTA}/${nome}`);
}
await b.close();
