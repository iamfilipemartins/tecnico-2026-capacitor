// Medição: uma temporada inteira pelo botão principal (cada partida simulada de uma vez, como "pular para o fim"),
// depois salvar e abrir o jogo e gerar o código do jogo. Roda no Node e no Hermes (o motor JavaScript do React Native);
// como rodar e os resultados: docs/DESEMPENHO.md.
import "./sorte.js";  // primeiro: o motor guarda Math.random ao carregar
import {BASE, setG} from "../src/estado.ts";
import {novoJogo} from "../src/engine/temporada.ts";
import {proximoPasso} from "../src/comandos.ts";
import {rodarAte} from "../src/engine/rodada.ts";
import {concluirCopa} from "../src/engine/copa.ts";
import {concluirPerna, concluirRodada, envolvidoPlayoff} from "../src/engine/temporada.ts";
import {compactar, descompactar} from "../src/save/compactar.ts";
import {codigoDe, lerTextoJogo} from "../src/save/codigo.ts";

const agora = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const log = typeof print === "function" ? print : console.log;  // print: Hermes
const ms = x => Math.round(x);

const t0 = agora();
const G = novoJogo(BASE, "TEM", false); setG(G);
const t1 = agora();
let passos = 0;
const tempos = [];
while (passos++ < 400) {
  const a = agora(), rot = G.partida ? G.partida.tipo + " " + G.partida.rot : G.fase + (G.merc ? " dia " + G.merc.dia : "");
  if (G.partida) {
    const tipo = G.partida.tipo; rodarAte(G, 90, false);
    if (tipo === "copa") concluirCopa(G, true); else if (tipo === "playoff") concluirPerna(G, !envolvidoPlayoff(G)); else concluirRodada(G);
  } else if (proximoPasso(G) === "temporada") break;
  tempos.push([agora() - a, rot]);
}
const t2 = agora();
const s = compactar(G), G2 = descompactar(s.meta, s.jog, BASE);
const t3 = agora();
const cod = codigoDe({v: 1, meta: s.meta, jog: s.jog});
const t4 = agora();
const lido = lerTextoJogo(cod);
const t5 = agora();

log(JSON.stringify({novoJogo: ms(t1 - t0), temporada: ms(t2 - t1), passos: tempos.length, salvarAbrir: ms(t3 - t2), codigo: ms(t4 - t3), lerCodigo: ms(t5 - t4),
  tamanhoCodigo: cod.length, ok: !!G2 && lido.meta === s.meta && G.temp === 2027}));
const porTipo = {};
for (const [d, r] of tempos) { const k = r.split(" ")[0]; porTipo[k] = ms((porTipo[k] || 0) + d); }
log("por tipo de passo (ms): " + JSON.stringify(porTipo));
log("passos mais lentos (ms): " + JSON.stringify(tempos.sort((x, y) => y[0] - x[0]).slice(0, 6).map(([d, r]) => [ms(d), r])));
