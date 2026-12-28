// Campinho ao vivo: o campo inteiro, deitado, logo abaixo do placar, com os 22 nas camisas da partida e a bola. Onde cada um
// está vem do motor (@jogo/motor/campo, quadroDoCampo: a posse, a pressão, a estratégia e os lances do minuto); aqui só se
// desenha. O mandante fica sempre à esquerda e o visitante à direita. Cada jogada dura LANCE minutos do relógio: a cada
// jogada nova, os jogadores deslizam até o lugar novo e a bola vai até o pé de quem a recebe, nesse mesmo tempo, o que dá o
// movimento contínuo. Em 4x e com movimento reduzido, os jogadores pulam de um quadro para o outro. Com WebGL, o campinho é
// em 3D (campinho3d.js), e este desenho fica escondido. Numa substituição, o jogo para e uma tarja diz quem entra e quem sai.
import {G} from "../estado.js";
import {REPLAY_GOL} from "@jogo/motor/data/base";
import {CAMPINHO, LANCE, quadroDaDeixa, quadroDepois, quadroDoCampo, quadrosDaCena} from "@jogo/motor/campo";
import {DESENHO, coresDaCena} from "@jogo/motor/replay";
import {msPorMinuto, ritmoDaDeixa} from "@jogo/motor/aovivo";
import {corPeito, desenhoCamisa, nomeCurto} from "@jogo/motor/consultas";
import {esc} from "@jogo/motor/texto";
import {$} from "./base.js";
import {campo3D, levando3D, noCampo3D, pode3D} from "./campinho3d.js";
import {bolaDefs, bolaSVG, camisa, corTxt} from "./replay.js";
import {tem3D} from "./replay3d.js";

const {larg: W, alt: H} = CAMPINHO, ESCALA = .62;
/** o campinho aparece na versão com replay, se o técnico não o desligou */
export const campinhoLigado = () => REPLAY_GOL && !G.semCampo;

// as linhas do campo (medidas de um campo de 105 × 68, na escala do desenho: 100 × 64)
function linhas() {
  const {area: [ax, ay], pequena: [px, py], gol, marca, raio} = CAMPINHO, m = H / 2;
  const lado = inv => { const X = v => inv ? W - v : v, s = inv ? -1 : 1;
    return `M${X(0)} ${m - ay / 2}H${X(ax)}V${m + ay / 2}H${X(0)}M${X(0)} ${m - py / 2}H${X(px)}V${m + py / 2}H${X(0)}` +
      `M${X(ax)} ${m - 7.3}A${raio} ${raio} 0 0 ${inv ? 0 : 1} ${X(ax)} ${m + 7.3}` +
      `M${X(0)} ${m - gol / 2}H${X(0) - s * 1.8}V${m + gol / 2}H${X(0)}`; };
  const faixas = Array.from({length: 10}, (_, k) => k % 2 ? `<rect x="${k * 10}" y="0" width="10" height="${H}" fill="rgba(255,255,255,.035)"/>` : "").join("");
  return `<rect x="-3" y="-3" width="${W + 6}" height="${H + 6}" rx="2" fill="#2f7a3d"/>${faixas}` +
    `<path d="M0 0H${W}V${H}H0ZM${W / 2} 0V${H}${lado(false)}${lado(true)}" fill="none" stroke="rgba(255,255,255,.6)" stroke-width=".35"/>` +
    `<circle cx="${W / 2}" cy="${m}" r="${raio}" fill="none" stroke="rgba(255,255,255,.6)" stroke-width=".35"/>` +
    [W / 2, marca, W - marca].map(x => `<circle cx="${x}" cy="${m}" r=".45" fill="rgba(255,255,255,.7)"/>`).join("");
}
// a moldura: o campo, a camada dos jogadores e a bola
export function campinhoHTML() {
  if (!campinhoLigado()) return "";
  return `<div class="cpv" id="vivoCampo" aria-hidden="true"><svg viewBox="-3 -3 ${W + 6} ${H + 6}">` +
    `<defs><clipPath id="cpCam"><path d="M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z"/></clipPath>${bolaDefs("cpBola")}</defs>${linhas()}` +
    `<g class="cpj"></g><g class="cpb"><g transform="scale(${Math.round(.95 / DESENHO.bola * 1e4) / 1e4})">${bolaSVG("cpBola")}</g></g></svg><div class="cptr" hidden></div><div class="cpav" hidden></div></div>`;
}
// as marcas dos lances dos últimos minutos, sobre a cabeça do jogador
const MARCA = {
  am: `<rect x="-.75" y="-4.6" width="1.5" height="2.1" rx=".2" fill="#f2c94c" stroke="#0005" stroke-width=".15"/>`,
  vm: `<rect x="-.75" y="-4.6" width="1.5" height="2.1" rx=".2" fill="#e03b3b" stroke="#0005" stroke-width=".15"/>`,
  les: `<path d="M-.35-4.8h.7v.75h.75v.7h-.75v.75h-.7v-.75h-.75v-.7h.75Z" fill="#e03b3b" stroke="#fff" stroke-width=".18"/>`,
  ent: `<path d="M0-5 1-3.5H-1Z" fill="#5fd38a" stroke="#0005" stroke-width=".15"/>`};
// o desenho de um jogador: a camisa (do goleiro, ou do time, com as listras da camisa 1) e o número
function jogadorSVG(P, j, cores) {
  const gk = j.s === "G", papel = gk ? "g" : j.l === "h" ? "a" : "d", c = gk ? cores[j.l === "h" ? "a" : "h"] : cores.h;
  const um = j.l === "h" ? c.um.at : c.um.def, d = !gk && um ? desenhoCamisa(um) : null, p = G.P[j.id];
  const tinta = corTxt(gk ? c.gol : d && corPeito(um) || (j.l === "h" ? c.at : c.def)[0]);
  const borda = d ? ` style="paint-order:stroke;stroke:${tinta === "#fff" ? "#111" : "#fff"};stroke-width:.7px"` : "";
  return `<g transform="scale(${ESCALA})">${camisa(papel, c, d, "cpCam")}${p?.cam ? `<text class="nu" y="1.9" fill="${tinta}"${borda}>${esc(p.cam)}</text>` : ""}</g>`;
}
// a tarja da substituição: o nome de quem entra e o de quem sai, uma linha para cada troca, com a cor do time
function tarja(raiz, P, parada) {
  const el = raiz.querySelector(".cptr"), k = parada ? String(parada.t0) : ""; if ((el.dataset.k || "") === k) return; el.dataset.k = k; el.hidden = !parada; if (!parada) return; el.classList.toggle("vs", parada.duplas.length > 1);
  const cores = coresDaCena(P, "h"), quem = ({id}, c, s) => `<span class="${c}"><i>${s}</i>${G.P[id].cam ? `<small>${esc(G.P[id].cam)}</small>` : ""}<b>${esc(nomeCurto(G.P[id].n))}</b></span>`;
  el.innerHTML = `<span class="ctt">${parada.duplas.length > 1 ? "Substituições" : "Substituição"}<u>toque para pular</u></span>` +
    parada.duplas.map(d => `<span class="ctl" style="--ct:${(d.l === "h" ? cores.at : cores.def)[0]}">${quem(d.entra, "ce", "▲")}${quem(d.sai, "cs", "▼")}</span>`).join("");
}
/** o que a bola parada é, na tarja antes da cena dela */
export const PARADAS = {esc: "Escanteio", fal: "Falta", lat: "Lateral", pen: "Pênalti"};
// a tarja da bola parada (null: nenhuma); depois: quanto espera para aparecer (ms)
function avisa(raiz, parada, depois = 0) { const el = raiz.querySelector(".cpav"); if (el.hidden && !parada) return; el.hidden = !parada; el.style.animationDelay = `${depois}ms`; el.textContent = parada ? PARADAS[parada] : ""; }
/** o campinho no minuto m: cria quem chegou, tira quem saiu, marca os lances e, numa jogada nova, manda cada um (e a bola)
 *  para o lugar do quadro novo. replay: há uma cena na tela (o campinho está escondido pelo estilo, .emrep), e em 3D o canvas
 *  é dela; rola: o jogo está andando; parada: a substituição que está na tela (a do motor); deixa: a bola vai até o começo da
 *  cena de um lance (a do motor), e chegou é chamado quando ela chega; T: a partida como a tela a conta (partidaNaTela), que
 *  até a cena se resolver ainda não tem o lance dela */
export function campinhoNaTela(P, T, m, {esconder, replay, rola, parada, deixa, chegou}) {
  const raiz = $("vivoCampo"); if (!raiz) return;
  raiz.hidden = !!esconder; tarja(raiz, P, esconder || replay ? null : parada); if (!deixa) avisa(raiz, null); if (esconder || replay) { raiz.dataset.esc = "1"; return; }
  if (pode3D()) return em3D(raiz, P, T, m, {rola, parada, deixa, chegou});
  // o aparelho perdeu o 3D no meio do jogo, ou não acompanha: volta o desenho
  if (raiz.classList.contains("v3")) { raiz.classList.remove("v3"); delete raiz.dataset.m; }
  const voltou = !!raiz.dataset.esc; delete raiz.dataset.esc;
  if (deixa && raiz.dataset.m) {
    if (raiz.dataset.lance !== "deixa") { desenhar(raiz, P, quadroDaDeixa(quadroDoCampo(G, T, m), deixa.inicio), `${deixa.dur}ms`); avisa(raiz, deixa.inicio.parada, deixa.dur * .6); }
    return;
  }
  if (!voltou && !trocaNova(raiz, parada) && raiz.dataset.m === String(m)) return;
  const primeiro = !raiz.dataset.m || voltou; raiz.dataset.m = m;
  const q = voltou ? quadroDepois(G, T, m) : quadroDoCampo(G, T, m);
  // o deslize dura a jogada inteira; parado em 4x, com movimento reduzido, no primeiro quadro e na volta de uma cena
  const parado = primeiro || (G.vel || 1) >= 4 || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // a jogada que sai do meio depois de uma saída de bola começa na saída, mesmo se ela não chegou a ser desenhada (o
  // relógio andou logo depois da cena do gol, com o campinho escondido): a saída aparece na hora e a bola sai dela
  const k = q.lance[0] === "p" ? +q.lance.slice(1) - 1 : -1;
  if (!parado && k >= 0 && raiz.dataset.lance !== q.lance && raiz.dataset.lance !== `s${k}`) { desenhar(raiz, P, quadroDoCampo(G, P, k), "0ms"); raiz.getBoundingClientRect(); }
  desenhar(raiz, P, q, parado ? "0ms" : `${LANCE * msPorMinuto(G)}ms`);
}
// uma substituição que ainda não foi desenhada
const trocaNova = (raiz, parada) => { if (!parada || raiz.dataset.par === String(parada.t0)) return false; raiz.dataset.par = parada.t0; return true; };
// em 3D: a cena tem o ritmo dela; daqui vão só os quadros do minuto (quadrosDaCena, no motor)
function em3D(raiz, P, T, m, {rola, parada, deixa, chegou}) {
  // numa deixa, o campinho segue de onde está (mesmo se a tela foi refeita no meio dela)
  const voltou = !!raiz.dataset.esc, quadros = levando3D(deixa) || (noCampo3D(raiz) && !voltou && raiz.dataset.m === String(m) && !trocaNova(raiz, parada)) ? [] : quadrosDaCena(G, T, m, noCampo3D(raiz) ? raiz.dataset.lance ?? null : null, voltou);
  const op = {rola, parada, deixa, ritmo: ritmoDaDeixa(G), chegou, avisa: qual => avisa(raiz, qual), parado: !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches, numero: id => G.P[id]?.cam, nome: id => nomeCurto(G.P[id].n)};
  campo3D(raiz, G, P, quadros, op); if (quadros.length) raiz.dataset.lance = quadros.at(-1).q.lance;
  raiz.dataset.m = m; delete raiz.dataset.esc;
}
function desenhar(raiz, P, q, tempo) {
  const jg = raiz.querySelector(".cpj"), bola = raiz.querySelector(".cpb");
  // na mesma jogada, ninguém sai do lugar (só entram e saem jogadores e mudam as marcas)
  const nova = raiz.dataset.lance !== q.lance; raiz.dataset.lance = q.lance;
  if (nova) raiz.style.setProperty("--cpT", tempo);
  const cores = {h: coresDaCena(P, "h"), a: coresDaCena(P, "a")}, vivos = new Set(), andando = jg.children.length > 0 && tempo !== "0ms";
  for (const j of q.jog) {
    vivos.add(String(j.id));
    let el = jg.querySelector(`[data-id="${j.id}"]:not([data-fora])`);
    if (!el) { el = document.createElementNS("http://www.w3.org/2000/svg", "g"); el.setAttribute("class", "cj"); el.dataset.id = j.id; el.style.transition = "none"; el.innerHTML = jogadorSVG(P, j, cores) + `<g class="mk"></g><text class="cn" y="4.6"></text>`; jg.appendChild(el);
      // quem entra numa troca vem da lateral
      el.style.transform = andando ? "translate(52px,-1px)" : `translate(${j.x}px,${j.y}px)`; el.getBoundingClientRect(); el.style.transition = andando ? "transform 1.3s ease-in-out" : ""; if (andando) { el.style.transform = `translate(${j.x}px,${j.y}px)`; const e = el; setTimeout(() => { e.style.transition = ""; }, 1400); } }
    if (nova) el.style.transform = `translate(${j.x}px,${j.y}px)`;
    el.classList.toggle("sai", j.marca === "vm");
    const mk = el.querySelector(".mk"), k = j.marca || ""; if (mk.dataset.k !== k) { mk.dataset.k = k; mk.innerHTML = k ? MARCA[k] : ""; }
    const nome = q.bola.dono === j.id ? nomeCurto(G.P[j.id].n) : "", cn = el.querySelector(".cn"); if (nova && cn.textContent !== nome) cn.textContent = nome;
  }
  // quem saiu do jogo vai até a lateral e some
  for (const el of [...jg.children]) if (!vivos.has(el.dataset.id) && !el.dataset.fora) {
    if (!andando) { el.remove(); continue; }
    el.dataset.fora = 1; el.querySelector(".cn").textContent = ""; el.style.transition = "transform 1.2s ease-in-out,opacity .3s 1s"; el.style.transform = "translate(48px,-2px)"; el.style.opacity = 0; setTimeout(() => el.remove(), 1400);
  }
  if (nova) bola.style.transform = `translate(${q.bola.x}px,${q.bola.y}px)`;
  raiz.classList.toggle("ataque", q.ataque);
}
