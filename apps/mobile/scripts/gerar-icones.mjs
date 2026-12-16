// Desenha o ícone e a abertura do app (assets/*.png) a partir de SVG, com o Chromium do Playwright. O `expo prebuild`
// gera todos os tamanhos para Android e iOS a partir destes arquivos (app.config.ts).
//   node apps/mobile/scripts/gerar-icones.mjs
// Outra marca: TITULO="Outro nome" troca o nome escrito na abertura e PASTA=outra/pasta grava em outro lugar (por
// exemplo, a pasta expo/ da marca: MARCA=pasta no app.config.ts).
//  - icone.png: o ícone inteiro (gramado e bola), 1024×1024, sem transparência (iOS e o ícone comum do Android);
//  - icone-frente.png: só a bola, dentro da área segura do ícone adaptável do Android (o fundo é o verde do app); é
//    também a imagem da abertura no Android;
//  - splash.png: a bola e o nome do jogo, sobre fundo transparente (a abertura do iOS, que põe o verde atrás).
import {chromium} from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const AQUI = import.meta.dirname;
const TITULO = (process.env.TITULO || "Técnico 2026").toUpperCase().replace(/[<&]/g, "");
const PASTA = path.resolve(process.env.INIT_CWD || process.cwd(), process.env.PASTA || path.join(AQUI, "../assets"));
fs.mkdirSync(PASTA, {recursive: true});
const VERDE = "#165630", FAIXA = "#1d6a3b", LINHA = "rgba(255,255,255,.55)", ESCURO = "#16301f";
const fonte = fs.readFileSync(path.join(AQUI, "../assets/fontes/BigShoulders-800.ttf")).toString("base64");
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
// o nome numa linha só (encolhido na hora de desenhar, se não couber na largura)
const titulo = (w, y, t) => `<text x="${w / 2}" y="${y}" text-anchor="middle" font-family="BSD" font-weight="800" font-size="${t}" fill="#fff" letter-spacing="2" data-max="${w * 0.94}">${TITULO}</text>`;

const arquivos = {
  "icone.png": [1024, 1024, campo(1024, 1024) + bola(512, 512, 250)],
  "icone-frente.png": [1024, 1024, bola(512, 512, 190)],
  "splash.png": [1274, 648, bola(637, 200, 200) + titulo(1274, 610, 170)]
};
const b = await chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? {executablePath: "/opt/pw-browsers/chromium"} : {});
const p = await b.newPage();
for (const [nome, [w, h, corpo]] of Object.entries(arquivos)) {
  await p.setViewportSize({width: w, height: h});
  await p.setContent(`<style>@font-face{font-family:BSD;src:url(data:font/ttf;base64,${fonte})}html,body{margin:0;background:transparent}</style>${svg(w, h, corpo)}`);
  await p.evaluate(async () => {
    await document.fonts.ready;
    for (const t of document.querySelectorAll("text[data-max]")) if (t.getComputedTextLength() > +t.dataset.max) {
      t.setAttribute("textLength", t.dataset.max); t.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
  });
  await p.screenshot({path: path.join(PASTA, nome), omitBackground: nome !== "icone.png"});
  console.log(path.join(PASTA, nome));
}
await b.close();
