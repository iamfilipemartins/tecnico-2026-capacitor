// Grava em assets/som os sons da partida que o app toca, criados por @jogo/cena3d/sons (nenhum é gravação): node scripts/sons.mjs.
// Só é preciso rodar de novo quando sons.ts muda; o teste packages/cena3d/tests/sons.test.js confere se os arquivos estão em dia.
import fs from "node:fs";
import path from "node:path";
import {SONS, emWav, somDe} from "../../../packages/cena3d/src/sons.ts";

const pasta = path.join(import.meta.dirname, "../assets/som"); fs.mkdirSync(pasta, {recursive: true});
let total = 0;
for (const nome of SONS) { const x = emWav(somDe(nome)); fs.writeFileSync(path.join(pasta, `${nome}.wav`), x); total += x.length; }
console.log(`${SONS.length} sons, ${Math.round(total / 1024)} KB, em ${path.relative(process.cwd(), pasta)}`);
