// Confere que uma pasta (uma build, ou o código) não leva nomes reais de clubes, estádios, jogadores ou competições.
// Uso: node scripts/conferir-build.mjs pasta [outra-pasta...]   (npm run conferir: o código e as builds)
import fs from "node:fs";
import path from "node:path";
import {procurar} from "./nomes-proibidos.mjs";

let total = 0, achados = 0;
for (const pasta of process.argv.slice(2).length ? process.argv.slice(2) : ["dist"]) {
  const arquivos = fs.statSync(pasta).isFile() ? [pasta]
    : fs.readdirSync(pasta, {recursive: true}).map(f => path.join(pasta, f)).filter(f => !f.split(path.sep).includes("node_modules") && /\.(html|js|mjs|ts|tsx|css|json|webmanifest|md)$/.test(f) && fs.statSync(f).isFile());
  for (const f of arquivos) {
    total++;
    const nomes = procurar(fs.readFileSync(f, "utf8"));
    if (nomes.length) { achados += nomes.length; console.log(`${f}: ${nomes.join(", ")}`); }
  }
}
console.log(`${total} arquivos conferidos: ${achados ? achados + " nomes reais encontrados" : "nenhum nome real"}.`);
process.exit(achados ? 1 : 0);
