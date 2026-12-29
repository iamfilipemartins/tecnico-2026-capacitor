// Rever os lances do seu jogo na tela do fim da rodada: o botão embaixo do placar, os gols da lista que se abrem com um toque e a janela
// com a cena, o placar daquele momento e os botões para voltar, repetir e seguir. Que lances são e a cena de cada um vêm do motor
// (@jogo/motor/rever); aqui, a janela, com as mesmas cenas do jogo ao vivo (replay3d.js e replay.js), sempre no ritmo de 1x.
import {G} from "../estado.js";
import {RITMO_CAMPO} from "@jogo/motor/aovivo";
import {meuJogo as meuJogoDe} from "@jogo/motor/consultas";
import {ladoDe} from "@jogo/motor/engine/rodada";
import {comoPartida, cenaParaRever, lancesParaRever, nomeDoRever} from "@jogo/motor/rever";
import {rotulosDaCena} from "@jogo/motor/rotulos";
import {fundoDaCena, trilhaDaCena} from "@jogo/cena3d/trilha";
import {esc} from "@jogo/motor/texto";
import {$} from "./base.js";
import {placar} from "./render.js";
import {animarCena, cenaSVG} from "./replay.js";
import {cena3D, chegando3D, espera3D, prepara3D, tem3D} from "./replay3d.js";
import {acordaSom, cala, fundo, toca} from "./som.js";

const ESPERA_3D = 2500;  // ms: quanto a cena espera, no máximo, pelo 3D
/** os lances do seu jogo terminado que dá para rever */
export const lancesDe = j => lancesParaRever(G, j);
/** o botão embaixo do placar ("" se não há lance para rever) */
export const reverHTML = j => { const l = lancesDe(j); return l.length ? `<div class="rvb"><button type="button" data-rv="0"><i aria-hidden="true">▶</i>${nomeDoRever(l)}</button></div>` : ""; };

// a janela aberta: o jogo, os lances, qual deles, a cena que está passando e quem abriu (para o foco voltar)
let j = null, l = [], n = 0, cena = null, dono = null, vez = 0;
export const revendo = () => !!j;
const para = () => { vez++; cena?.parar(); cena = null; cala(); };
/** o que houve, por extenso */
function legenda(x) {
  const nome = `<b>${esc(G.P[x.autor].n)}</b>`; if (x.tipo === "pen") return `${nome} ${x.ok ? "converteu" : "perdeu"} a cobrança`; if (x.tipo === "pp") return `${nome} perdeu o pênalti`;
  const [, , , , passe, como] = j.ev[x.i]; return `Gol de ${nome}${como === "pen" ? ", de pênalti" : como === "fal" ? ", de falta" : passe != null && G.P[passe] ? `, com assistência de ${esc(G.P[passe].n)}` : ""}`;
}
/** abre a janela no lance k do seu último jogo */
export function abrirRever(k) {
  j = meuJogoDe(G) ?? null; l = lancesDe(j); if (!l[k]) { j = null; return; }
  dono = document.activeElement; prepara3D(); acordaSom();
  const el = document.createElement("div"); el.id = "rever"; el.className = "ficha rever"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", nomeDoRever(l).replace(/ \(.*/, ""));
  el.innerHTML = `<div class="fbar"><button type="button" data-rx="1">✕ Fechar</button><span id="rvQual"></span></div><div class="fcorpo"><div class="placar" id="rvPl"></div><div class="rep" id="rvCena"></div><p id="rvLeg" aria-live="polite"></p>` +
    `<div class="tools"><button type="button" id="rvAntes">Anterior</button><button type="button" class="pri" id="rvDeNovo">De novo</button><button type="button" id="rvDepois">Próximo</button></div></div>`;
  el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.rx) fecharRever(); else if (b.id === "rvAntes") mostra(n - 1); else if (b.id === "rvDepois") mostra(n + 1); else if (b.id === "rvDeNovo") mostra(n); });
  el.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.preventDefault(); fecharRever(); }
    // o foco não sai da janela
    if (e.key === "Tab") { const bs = [...el.querySelectorAll("button:not(:disabled)")], i = bs.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === bs.length - 1) { e.preventDefault(); bs.at(e.shiftKey ? -1 : 0).focus(); } }
  });
  document.body.append(el); document.body.classList.add("comficha"); mostra(k); $("rvDeNovo").focus();
}
export function fecharRever() { if (!j) return false; para(); j = null; $("rever")?.remove(); document.body.classList.remove("comficha"); if (dono?.isConnected) dono.focus(); dono = null; return true; }
function mostra(k) {
  const x = l[k]; if (!x) return; para(); n = k;
  const disputa = x.tipo === "pen", foco = document.activeElement;
  $("rvQual").textContent = `${k + 1} de ${l.length}`; $("rvLeg").innerHTML = legenda(x);
  $("rvPl").innerHTML = placar(j.h, j.a, G.ult.rot + (j.cl ? ` · ${j.cl}` : ""), disputa ? j.gh : x.gh, disputa ? j.ga : x.ga, disputa ? `pênaltis ${x.gh} × ${x.ga}` : `${x.min}'`);
  $("rvAntes").disabled = !k; $("rvDepois").disabled = k === l.length - 1; if (foco?.disabled) $("rvDeNovo").focus();
  const el = $("rvCena"), rot = cenaParaRever(G, j, x), t = rot && rotulosDaCena(G, comoPartida(j), rot), inv = x.l !== ladoDe(j, G.clube); el.classList.toggle("inv", inv);
  if (!t) { el.innerHTML = ""; el.hidden = true; return; }
  el.hidden = false; el.setAttribute("role", "img"); el.setAttribute("aria-label", `Cena do lance: ${$("rvLeg").textContent}`);
  // os sons da cena, com a torcida mais baixa que na partida
  const P = comoPartida(j), trilha = trilhaDaCena(P, rot, toca), aoPasso = x => { trilha.ate(x); fundo(x < 1 ? .7 * fundoDaCena(P, rot, x) : 0); };
  const dur = Math.round(rot.dur / RITMO_CAMPO[1]), op = {numeros: t.numeros, rotulos: t.nomes, rodape: t.fim, grito: t.grito, dica: ""}, agora = vez, chegando = chegando3D();
  const abre = () => { if (tem3D()) { cena = cena3D(el, G, rot, {...op, dur, aoPasso}); return; } el.innerHTML = cenaSVG(rot, {inv, ...op}); cena = animarCena(el, rot, {inv, dur, aoPasso}); };
  if (!chegando) return abre();
  espera3D(el, t.fim, ""); let foi = false; const vai = () => { if (foi || vez !== agora) return; foi = true; abre(); }; chegando.then(vai); setTimeout(vai, ESPERA_3D);
}
