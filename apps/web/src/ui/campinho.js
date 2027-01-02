// Campinho ao vivo: o campo inteiro, deitado, logo abaixo do placar, com os 22 nas camisas da partida e a bola. Onde cada um
// está vem do motor (@jogo/motor/campo, quadroDoCampo: a posse, a pressão, a estratégia e os lances do minuto); aqui só se
// desenha. O mandante começa à esquerda, e os times trocam de lado no intervalo (comoSeVe; em 3D, a câmera). Cada jogada dura LANCE minutos do relógio: a cada
// jogada nova, os jogadores deslizam até o lugar novo e a bola vai até o pé de quem a recebe, nesse mesmo tempo, o que dá o
// movimento contínuo. Em 4x e com movimento reduzido, os jogadores pulam de um quadro para o outro. Com WebGL, o campinho é
// em 3D (campinho3d.js), e este desenho fica escondido. Numa substituição, o jogo para e uma tarja diz quem entra e quem sai;
// em 3D, os gols e as grandes chances também acontecem nele, e não numa cena à parte;
// num cartão ou numa lesão, a falta acontece, o jogo para, e a tarja diz de quem é. O expulso deixa o campo, a falta é cobrada, e só então
// o relógio volta a andar.
import {G} from "../estado.js";
import {REPLAY_GOL} from "@jogo/motor/data/base";
import {CAMPINHO, CASO_DE_CIMA, COBRA_DE_CIMA, LANCE, SAI_DE_CIMA, avisoDaDeixa, comoSeVe, quadrosDaDeixa, quadroDepois, quadroDaCobranca, quadroDoExpulso, quadroDoCampo, quadroNoCaso, quadrosDaCena} from "@jogo/motor/campo";
import {DESENHO, coresDaCena} from "@jogo/motor/replay";
import {COBRANCAS, EXPULSO, foiFalta, msPorMinuto, nomeDoCaso, ritmoDoCampo} from "@jogo/motor/aovivo";
import {lanceNoCampinho} from "@jogo/cena3d/palco";
import {camisaNaCena} from "@jogo/motor/camisa";
import {PARADAS, avisoDaParada} from "@jogo/motor/rotulos";
import {nomeCurto} from "@jogo/motor/consultas";
import {esc} from "@jogo/motor/texto";
import {$} from "./base.js";
import {campo3D, noCampo3D, pode3D, temCampo3D} from "./campinho3d.js";
import {camisaEm, recorte} from "./camisa.js";
import {bolaDefs, bolaSVG} from "./replay.js";
import {tem3D} from "./replay3d.js";
import {MARCA as APITO, doCaso} from "@jogo/cena3d/trilha";
import {somDoJogo, vv} from "./vivo.js";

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
    `<defs>${recorte("cpCam")}${bolaDefs("cpBola")}</defs>${linhas()}` +
    `<g class="cpj"></g><g class="cpb"><g transform="scale(${Math.round(.95 / DESENHO.bola * 1e4) / 1e4})">${bolaSVG("cpBola")}</g></g></svg><div class="cptr" hidden></div><div class="cpav" hidden></div></div>`;
}
// as marcas dos lances dos últimos minutos, sobre a cabeça do jogador
const MARCA = {
  am: `<rect x="-.75" y="-4.6" width="1.5" height="2.1" rx=".2" fill="#f2c94c" stroke="#0005" stroke-width=".15"/>`,
  vm: `<rect x="-.75" y="-4.6" width="1.5" height="2.1" rx=".2" fill="#e03b3b" stroke="#0005" stroke-width=".15"/>`,
  les: `<path d="M-.35-4.8h.7v.75h.75v.7h-.75v.75h-.7v-.75h-.75v-.7h.75Z" fill="#e03b3b" stroke="#fff" stroke-width=".18"/>`,
  ent: `<path d="M0-5 1-3.5H-1Z" fill="#5fd38a" stroke="#0005" stroke-width=".15"/>`};
// o desenho de um jogador: a camisa (do goleiro, ou do time) de costas, com o número
function jogadorSVG(P, j, cores) {
  const gk = j.s === "G", c = gk ? cores[j.l === "h" ? "a" : "h"] : cores.h;
  return `<g transform="scale(${ESCALA})">${camisaEm(camisaNaCena(c, gk ? "gol" : j.l === "h" ? "at" : "def"), G.P[j.id]?.cam, "cpCam")}</g>`;
}
// a tarja da substituição: o nome de quem entra e o de quem sai, uma linha para cada troca, com a cor do time. E a do cartão ou da lesão
// (cs: o caso, já com o cartão na tela): o que foi e com quem
function tarja(raiz, P, parada, cs) {
  const el = raiz.querySelector(".cptr"), k = parada ? String(parada.t0) : cs ? `c${cs.t0}` : ""; if ((el.dataset.k || "") === k) return; el.dataset.k = k; el.hidden = !k; if (!k) return; el.classList.remove("alto"); el.classList.toggle("vs", parada?.duplas.length > 1);
  const cores = coresDaCena(P, "h"), quem = ({id}, c, s) => `<span class="${c}"><i>${s}</i>${G.P[id].cam ? `<small>${esc(G.P[id].cam)}</small>` : ""}<b>${esc(nomeCurto(G.P[id].n))}</b></span>`, cor = l => (l === "h" ? cores.at : cores.def)[0];
  const topo = t => `<span class="ctt">${t}<u>toque para pular</u></span>`;
  el.innerHTML = parada ? topo(parada.duplas.length > 1 ? "Substituições" : "Substituição") + parada.duplas.map(d => `<span class="ctl" style="--ct:${cor(d.l)}">${quem(d.entra, "ce", "▲")}${quem(d.sai, "cs", "▼")}</span>`).join("")
    : topo(nomeDoCaso(cs)) + `<span class="ctl um" style="--ct:${cor(cs.l)}">${quem(cs, `cc ${cs.tipo}`, cs.tipo === "les" ? "✚" : "")}</span>`;
}
// a tarja da bola parada, ou o nome de uma cobrança (null: nenhuma); depois: quanto espera para aparecer (ms)
function avisa(raiz, parada, depois = 0) { const el = raiz.querySelector(".cpav"); if (el.hidden && !parada) return; el.hidden = !parada; el.style.animationDelay = `${depois}ms`; el.textContent = parada ? PARADAS[parada] ?? parada : ""; }
/** o campinho no minuto m: cria quem chegou, tira quem saiu, marca os lances e, numa jogada nova, manda cada um (e a bola)
 *  para o lugar do quadro novo. replay: há uma cena na tela (o campinho está escondido pelo estilo, .emrep), e em 3D o canvas
 *  é dela; rola: o jogo está andando; parada: a substituição que está na tela (a do motor); segura: há uma a caminho, e o campinho
 *  ainda não a mostra; deixa: a bola vai até o começo da
 *  cena de um lance (a do motor); caso: o cartão ou a lesão em curso (a festa do motor, com a hora
 *  de agora), houve é chamado quando a falta (ou a queda) acontece, saiu, quando o expulso deixa o campo, e cobrou, quando ela é batida; T: a partida como a tela a conta (partidaNaTela), que
 *  até a cena se resolver ainda não tem o lance dela */
export function campinhoNaTela(P, T, m, {esconder, replay, rola, parada, segura, deixa, caso, houve, saiu, cobrou}) {
  const raiz = $("vivoCampo"); if (!raiz) return;
  const some = esconder || replay, c = caso?.caso, indo = !!c && c.cobra == null && c.sai != null && (c.saiu || caso.agora >= c.sai); raiz.hidden = !!esconder; tarja(raiz, P, some ? null : parada, !some && c && caso.agora >= c.cartao && !indo && (c.cobra == null || c.sai == null) ? c : null);  // (a do amarelo fica até a cobrança)
  if (!deixa) avisa(raiz, some || !c ? null : c.cobra != null ? COBRANCAS[c.volta] : indo ? EXPULSO : foiFalta(c) && caso.agora >= c.falta && caso.agora < c.cartao ? "fal" : null); if (some) { raiz.dataset.esc = "1"; return; }
  raiz.querySelector(".cpav").classList.toggle("baixo", !pode3D() && (indo || (!!c && c.cobra != null && raiz.querySelector(".cptr").classList.contains("alto"))));  // (o expulso sai por cima)
  if (pode3D()) return em3D(raiz, P, T, m, {rola, parada, segura, caso, houve, saiu, cobrou});
  // o aparelho perdeu o 3D no meio do jogo, ou não acompanha: volta o desenho
  if (raiz.classList.contains("v3")) { raiz.classList.remove("v3"); delete raiz.dataset.m; }
  const voltou = !!raiz.dataset.esc; delete raiz.dataset.esc;
  if (deixa && raiz.dataset.m) {
    if (!raiz.dataset.lance?.startsWith("deixa")) { etapas(raiz, P, quadrosDaDeixa(quadroDoCampo(G, T, m), deixa.inicio), deixa.dur); const q = deixa.inicio.parada, em = deixa.dur * avisoDaDeixa(deixa.inicio); avisa(raiz, avisoDaParada(G, deixa.inicio), em); if (q === "fal" || q === "pen") setTimeout(() => { if (raiz.isConnected && !raiz.dataset.esc) somDoJogo(APITO); }, em); }
    return;
  }
  // um cartão ou uma lesão: os dois e a bola se encontram, e é aí que o jogo para
  if (c) {
    if (!raiz.dataset.m || voltou) desenhar(raiz, P, quadroDoCampo(G, T, m), "0ms"); raiz.dataset.m = minuto(T, m);
    const dur = CASO_DE_CIMA / ritmoDoCampo(G); if (raiz.dataset.caso !== String(c.t0)) { raiz.dataset.caso = c.t0; raiz.getBoundingClientRect(); setTimeout(() => { somDoJogo(doCaso(c)); houve(); }, Math.max(0, dur - (performance.now() - c.t0))); }
    // a tarja fica no alto, se é embaixo que eles estão
    const q = quadroNoCaso(G, T, m, c);
    // o expulso vai até a lateral, e a falta espera por ele
    if (indo) { const total = SAI_DE_CIMA / ritmoDoCampo(G); if (raiz.dataset.sai !== String(c.t0)) { raiz.dataset.sai = c.t0; setTimeout(saiu, Math.max(0, total - (performance.now() - c.sai))); } desenhar(raiz, P, quadroDoExpulso(q, c), `${total * .9}ms`); return; }
    // depois do cartão, cada um vai para o lugar dele na cobrança
    if (c.cobra != null) { const total = COBRA_DE_CIMA / ritmoDoCampo(G); if (raiz.dataset.cobra !== String(c.t0)) { raiz.dataset.cobra = c.t0; setTimeout(() => { somDoJogo([{som: "toque", vol: .3}]); cobrou(); }, Math.max(0, total - (performance.now() - c.cobra))); } desenhar(raiz, P, quadroDaCobranca(q, c), `${total * .6}ms`); return; }
    raiz.querySelector(".cptr").classList.toggle("alto", comoSeVe(q).jog.some(j => j.id === c.id && j.y > 40)); desenhar(raiz, P, q, `${dur}ms`); return;
  }
  if (!voltou && !trocaNova(raiz, parada) && raiz.dataset.m === minuto(T, m)) return;
  const primeiro = !raiz.dataset.m || voltou; raiz.dataset.m = minuto(T, m);
  const q = voltou ? quadroDepois(G, T, m) : quadroDoCampo(G, T, m);
  // o deslize dura a jogada inteira; parado em 4x, com movimento reduzido, no primeiro quadro e na volta de uma cena
  const parado = primeiro || (G.vel || 1) >= 4 || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // a jogada que sai do meio depois de uma saída de bola começa na saída, mesmo se ela não chegou a ser desenhada (o
  // relógio andou logo depois da cena do gol, com o campinho escondido): a saída aparece na hora e a bola sai dela
  const k = q.lance[0] === "p" ? +q.lance.slice(1) - 1 : -1;
  if (!parado && k >= 0 && raiz.dataset.lance !== q.lance && raiz.dataset.lance !== `s${k}`) { desenhar(raiz, P, quadroDoCampo(G, P, k), "0ms"); raiz.getBoundingClientRect(); }
  desenhar(raiz, P, q, parado ? "0ms" : `${LANCE * msPorMinuto(G)}ms`);
}
// as etapas de uma deixa, uma depois da outra (a cena do lance pode abrir no meio delas)
let proxima = 0;
function etapas(raiz, P, [{q, parte}, ...resto], dur) {
  clearTimeout(proxima); desenhar(raiz, P, q, `${dur * parte}ms`);
  if (resto.length) proxima = setTimeout(() => { if (raiz.isConnected && !raiz.dataset.esc && raiz.dataset.lance === q.lance) etapas(raiz, P, resto, dur); }, dur * parte);
}
// o que já está desenhado: o minuto, e quantos lances a tela já contou nele
const minuto = (T, m) => `${m}|${T.ev.length}`;
// uma substituição que ainda não foi desenhada
const trocaNova = (raiz, parada) => { if (!parada || raiz.dataset.par === String(parada.t0)) return false; raiz.dataset.par = parada.t0; return true; };
// em 3D: a cena tem o ritmo dela; daqui vão só os quadros do minuto (quadrosDaCena, no motor)
function em3D(raiz, P, T, m, {rola, parada, segura, caso, houve, saiu, cobrou}) {
  // num lance, o campinho segue de onde está (mesmo se a tela foi refeita no meio dele). Depois de um gol, ele volta na saída de bola; depois de
  // uma chance perdida, o jogo continua de onde todos estão
  const lance = lanceNoCampinho(vv, performance.now()), dele = raiz.dataset.noLance, voltou = !!raiz.dataset.esc || (!lance && dele === "gol"), seguiu = !lance && dele === "chance", ja = noCampo3D(raiz), parado = segura || (lance && (dele || (!ja && temCampo3D(P))));
  const quadros = parado || (ja && !voltou && !seguiu && raiz.dataset.m === minuto(T, m) && !trocaNova(raiz, parada)) ? [] : quadrosDaCena(G, T, m, ja ? raiz.dataset.lance ?? null : null, voltou, seguiu);
  if (lance) raiz.dataset.noLance = vv.gol.chance ? "chance" : "gol"; else delete raiz.dataset.noLance;
  const op = {rola, parada, seguiu, caso, houve, saiu, cobrou, ritmo: ritmoDoCampo(G), avisa: qual => avisa(raiz, vv.gol?.deixa ? avisoDaParada(G, vv.gol.deixa.inicio) : qual), parado: !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches, numero: id => G.P[id]?.cam, nome: id => nomeCurto(G.P[id].n)};
  campo3D(raiz, G, P, quadros, op); if (quadros.length) raiz.dataset.lance = quadros.at(-1).q.lance;
  if (!parado) raiz.dataset.m = minuto(T, m); delete raiz.dataset.esc;
}
function desenhar(raiz, P, quadro, tempo) {
  const q = comoSeVe(quadro), virou = raiz.dataset.virado !== String(!!q.virado); raiz.dataset.virado = !!q.virado; if (virou) tempo = "0ms";  // (no intervalo, ninguém atravessa o campo)
  const jg = raiz.querySelector(".cpj"), bola = raiz.querySelector(".cpb");
  // na mesma jogada, ninguém sai do lugar (só entram e saem jogadores e mudam as marcas)
  const nova = raiz.dataset.lance !== q.lance; raiz.dataset.lance = q.lance;
  if (nova) raiz.style.setProperty("--cpT", tempo);
  if (nova && tempo !== "0ms") somDoJogo([{som: "toque", vol: .2}]);  // a bola sai do pé de alguém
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
