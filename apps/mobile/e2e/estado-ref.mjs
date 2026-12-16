// Gera um jogo salvo de referência direto no motor e escreve no stdout, em JSON, as chaves do localStorage (as mesmas
// na versão web e no app no navegador). Uso: node e2e/estado-ref.mjs [clube] [rodadas]. O Node 24 lê o TypeScript do
// motor sem compilar; os ganchos abaixo só traduzem os apelidos de importação (@jogo/motor/*, @dados).
import {registerHooks} from "node:module";
import {fileURLToPath, pathToFileURL} from "node:url";

const raiz = fileURLToPath(new URL("../../../", import.meta.url));
const url = caminho => ({url: pathToFileURL(raiz + caminho).href, shortCircuit: true});
registerHooks({
  resolve(esp, ctx, prox) {
    if (esp === "@dados") return url("packages/dados/src/ficticio.ts");
    if (esp.startsWith("@jogo/motor/")) return url(`packages/motor/src/${esp.slice("@jogo/motor/".length)}.ts`);
    return prox(esp, ctx);
  }
});

await import("../src/motor.ts");
const est = await import("@jogo/motor/estado");
const {novaCarreira, proximoPasso, simularAteOFim, decidirPenaltis, fecharJogos} = await import("@jogo/motor/comandos");
const {salvarLocal} = await import("@jogo/motor/save/local");

const clube = process.argv[2] || "TEM", rodadas = Number(process.argv[3] || 6);
est.setG(novaCarreira(est.BASE, clube, false));
for (let i = 0; i < 400 && !(est.G.fase === "liga" && est.G.rod >= rodadas && est.G.modo !== "jogo"); i++) {
  if (proximoPasso(est.G) === "jogo") { simularAteOFim(est.G); decidirPenaltis(est.G); fecharJogos(est.G); }
}
const m = new Map();
salvarLocal({getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k)}, est.G, est.BASE);
process.stdout.write(JSON.stringify(Object.fromEntries(m)));
