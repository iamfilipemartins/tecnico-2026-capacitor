// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {telaLigada} from "@plataforma";
import {G, S} from "../estado.js";
import {disp, escalarAuto, fe, rendeFolego} from "@jogo/motor/engine/nucleo";
import {MINIMO, SUB, banco, contar, intervalo, papel, podeTrocar, trocaPermitida} from "@jogo/motor/engine/partida";
import {candidatosGol, goleirosNoBanco, idxLado, improvisadoAuto, linhaLivre, saiParaGoleiro} from "@jogo/motor/engine/goleiro";
import {EST, estDe, folegoSetor} from "@jogo/motor/engine/estrategia";
import {ladoDe, minhaPartida, pendente, rodarAte} from "@jogo/motor/engine/rodada";
import {concluirPerna, concluirRodada, envolvidoPlayoff} from "@jogo/motor/engine/temporada";
import {jogosTemp} from "@jogo/motor/engine/financas";
import {penaltis} from "@jogo/motor/engine/lances";
import {concluirCopa, empateCopa} from "@jogo/motor/engine/copa";
import {$, NOMES_POS, qtd, sw} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {eventos, psHTML, render, topo} from "./render.js";
import {narrarVivo, placarDisputa, registrarNarracao} from "./narrador.js";
import {escalacoesHTML, estatHTML, faixaNota, listaRes, mediaNota, virg} from "./resumos.js";
import {ajustarLed, estVivoHTML, golNoPainel, painelLed} from "./painel.js";
import {salvar} from "../save/persistencia.js";

// ---------- partida ao vivo: cada minuto em 0,25 s, todos os jogos da A e da B ao mesmo tempo ----------
export const MIN_MS = 250;
// pausa: null (bola rolando), "manual", "intervalo", "lesao" (troca obrigatória) ou "retomar" (app reaberto)
export const vv = {timer: 0, pausa: "retomar", painel: false, sel: null};
export const MIN_MS_ASSISTIR = Math.min(MIN_MS, 150);  // playoff sem o seu time: um minuto a cada 0,15 s
export function iniciarRelogio() { pararRelogio(); telaLigada(true); vv.pausa = null; vv.painel = false; vv.sel = null; vv.timer = setInterval(tick, G && G.partida && !minhaPartida(G) ? MIN_MS_ASSISTIR : MIN_MS / (G.vel || 1)); }
export function pararRelogio() { clearInterval(vv.timer); vv.timer = 0; telaLigada(false); }
export function pausar(motivo) { vv.pausa = motivo; }
export function continuar() { if (pendente(G)) return; vv.pausa = null; vv.painel = false; vv.sel = null; if (!vv.timer) { vv.timer = setInterval(tick, MIN_MS / (G.vel || 1)); telaLigada(true); } atualizarVivo(); topo(G.clube); scrollTo(0, 0); }  // volta ao placar
export function apitoFinal() {
  pararRelogio(); vv.gol = null; vv.intPend = false; clearTimeout(vv.golT);
  const P0 = minhaPartida(G);
  if (G.partida.tipo === "copa" && P0 && empateCopa(P0) && !P0.pen) P0.pen = penaltis(G, P0);  // empate no agregado (ou na final): pênaltis
  registrarNarracao(P0, true);
  if (G.partida.tipo === "liga") concluirRodada(G); else if (G.partida.tipo === "copa") concluirCopa(G, true); else concluirPerna(G, !envolvidoPlayoff(G));
  if (G.completou) G.aviso = `Faltavam jogadores disponíveis na sua escalação; completei com ${G.completou}.`;
  G.esc = G.esc.filter(id => disp(G.P[id]));
  if (G.esc.length < 11) G.esc = escalarAuto(G, G.clube, G.form, G.esc);
  render(); salvar(); scrollTo(0, 0);
}
// seu jogo da Copa empatado no fim: a disputa de pênaltis é mostrada ao vivo, uma cobrança a cada 4 minutos do relógio (1 s em 1x)
export function iniciarDisputa() {
  const P = minhaPartida(G);
  if (!P || G.partida.tipo !== "copa" || !empateCopa(P)) return false;
  if (!P.pen) P.pen = penaltis(G, P);
  if (P.penK == null) { P.penK = 0; P.penT = 0; }
  salvar(); atualizarVivo(); topo(G.clube);
  return true;
}
export function passoDisputa(P) {
  P.penT = (P.penT || 0) + 1;
  if (P.penT % 4) return;
  if (P.penK < P.pen.seq.length) { P.penK++; atualizarVivo(); if (P.penK % 4 === 0) salvar(); return; }
  if (P.penT >= (P.pen.seq.length + 2) * 4) apitoFinal();  // última cobrança na tela por uns 2 s e o apito
}
// bolinhas da disputa: cada cobrança (converteu ou perdeu) e as que faltam até a 5ª
export function disputaHTML(P) {
  const feitas = {h: [], a: []}, n = placarDisputa(P);
  P.pen.seq.slice(0, P.penK).forEach(x => feitas[x[0]].push(x[2]));
  const tot = Math.max(5, feitas.h.length, feitas.a.length);
  const bolas = l => Array.from({length: tot}, (_, i) => i < feitas[l].length ? (feitas[l][i] ? '<i class="ok" title="converteu">✓</i>' : '<i class="er" title="perdeu">✕</i>') : "<i></i>").join("");
  const linha = (l, s) => `<div class="dl"><span>${sw(s)}${esc(nomeC(s))}</span><b>${n[l]}</b><span class="bl">${bolas(l)}</span></div>`;
  return `<div class="disp" aria-label="Disputa de pênaltis">${linha("h", P.h)}${linha("a", P.a)}</div>`;
}
export function tick() {
  if (!G || !G.partida || vv.pausa || vv.toque) return;
  if (vv.gol && performance.now() < vv.gol.ate) return;  // o painel ainda está comemorando o gol
  const Pm = minhaPartida(G);
  if (Pm && Pm.penK != null) { passoDisputa(Pm); return; }
  // gol aos 45': o intervalo espera a comemoração e o comentário do gol
  if (vv.intPend) {
    vv.intPend = false;
    if (G.partida.min === 45 && Pm) { registrarNarracao(Pm); pausar("intervalo"); salvar(); if (S.aba === "jogo") render(); topo(G.clube); return; }
  }
  if (G.partida.min >= 90 && !pendente(G)) { if (!iniciarDisputa()) apitoFinal(); return; }  // troca obrigatória feita aos 90': apito (ou pênaltis), sem minuto 91
  if (Pm && vv.golP !== Pm) { vv.golP = Pm; vv.golN = Pm.gh + Pm.ga; vv.intPend = false; }  // placar antes do minuto: o gol do 1º minuto também comemora
  rodarAte(G, G.partida.min + 1, true);
  golNoPainel(minhaPartida(G));
  registrarNarracao(minhaPartida(G));
  const m = G.partida.min;
  if (pendente(G)) { const Pp = pendente(G); pausar("lesao"); vv.painel = true; vv.sel = Pp.golPend != null ? null : Pp.pend[0]; salvar(); }
  else if (m >= 90) { if (!(vv.gol && performance.now() < vv.gol.ate)) { if (!iniciarDisputa()) apitoFinal(); return; } }  // gol aos 90': primeiro a comemoração
  else if (m === 45 && minhaPartida(G)) { if (vv.gol && performance.now() < vv.gol.ate) vv.intPend = true; else { pausar("intervalo"); salvar(); } }  // assistindo ao playoff, não para no intervalo
  else if (m % 10 === 0) salvar();
  if (S.aba === "jogo") { if ($("vivoBox") && !vv.pausa) atualizarVivo(); else render(); }
  topo(G.clube);
}
// jogos sem o seu time (fase da Copa ou playoff da Série B): a lista de placares ao vivo, com o relógio e a barra de controles
export function pAssistir() {
  if (vv.pausa) iniciarRelogio();  // sem pausa: ao abrir (ou reabrir o app), o jogo segue sozinho
  let h = G.aviso ? `<div class="aviso">${esc(G.aviso)}</div>` : "";
  h += `<section class="bloco vivo sec" id="vivoBox"><div class="relogio" role="progressbar" aria-label="Minuto do jogo" aria-valuemin="0" aria-valuemax="90"><span id="vivoRel"></span></div><div id="vivoJogos"></div></section>`;
  h += `<div class="barra vivobar" id="vivoTools"></div>`;
  $("painel").innerHTML = h;
  atualizarVivo();
}
export function assistirHTML() {
  const V = G.partida, m = V.min;
  const estado = m === 0 ? "vai começar" : m >= 90 ? "fim" : `<b>${m}'</b> · ao vivo`;
  // Copa sem o seu time: a lista dos jogos da fase (empate vai para os pênaltis no fim)
  if (V.tipo === "copa") return `<h3 class="asst">${esc(V.rot)} · ${estado}</h3>${listaRes(V.A, m)}${m >= 90 ? "" : `<p class="muted asst-n">${V.A[0]?.p0 ? "Jogo de ida: ninguém é eliminado hoje, a vaga se decide na volta." : V.A[0]?.pi ? "Embaixo de cada placar, o agregado. Empate no agregado vai para os pênaltis." : "Empate no fim vai para os pênaltis."}</p>`}`;
  const perna = G.po.perna === 0 ? "ida" : "volta";
  const agr = perna === "volta" ? V.B.map(P => {
    const k = G.po.conf.findIndex(c => c.includes(P.h)), [hi, lo] = G.po.conf[k];
    const aH = G.po.ag[k][0] + (P.h === hi ? P.gh : P.ga), aL = G.po.ag[k][1] + (P.h === hi ? P.ga : P.gh);
    return `<p class="muted asst-n">No agregado: ${esc(nomeC(hi))} ${aH} × ${aL} ${esc(nomeC(lo))}${aH === aL ? ` · empate classifica o ${esc(nomeC(hi))}, mais bem colocado` : ""}</p>`;
  }).join("") : "";
  return `<h3 class="asst">Playoff da Série B · ${perna} · ${estado}</h3>${listaRes(V.B, m)}${agr}`;
}
export function pAoVivo() {
  if (!minhaPartida(G)) return pAssistir();
  if (pendente(G)) { vv.pausa = "lesao"; vv.painel = true; }  // reaberto com uma lesão esperando troca
  const P = minhaPartida(G), d = G.partida.B.includes(P) ? "B" : "A";
  let h = G.aviso ? `<div class="aviso">${esc(G.aviso)}</div>` : "";
  h += `<section class="bloco vivo sec" id="vivoBox"><div class="narra" id="narra" aria-live="polite" hidden></div><div class="placar"><div id="vivoPl"></div>${estVivoHTML(P)}<div id="vivoPen"></div><div class="relogio" role="progressbar" aria-label="Minuto do jogo" aria-valuemin="0" aria-valuemax="90"><span id="vivoRel"></span></div><div id="vivoEv"></div><div id="vivoSt"></div></div><div id="vivoTroca"></div></section>`;
  h += `<section class="bloco sec"><h2>Escalações</h2><div id="vivoEsc"></div></section>`;
  for (const x of d === "A" ? ["A", "B"] : ["B", "A"]) if (G.partida[x].length > (x === d ? 1 : 0)) h += `<section class="bloco sec"><h2 id="vivoT${x}"></h2><div id="vivo${x}"></div></section>`;
  // controles numa barra fixa no pé da tela: ficam sempre no mesmo lugar, mesmo com a lista de lances crescendo
  h += `<div class="barra vivobar" id="vivoTools"></div>`;
  $("painel").innerHTML = h;
  atualizarVivo();
}
export function atualizarVivo() {
  if (!$("vivoBox")) return;
  if (!minhaPartida(G)) {  // assistindo ao playoff da Série B
    const m = G.partida.min, bar = $("vivoTools"), chave = "assistir";
    $("vivoRel").style.width = m / 90 * 100 + "%"; $("vivoRel").parentElement.setAttribute("aria-valuenow", m);
    $("vivoJogos").innerHTML = assistirHTML();
    if (bar.dataset.k !== chave) {
      bar.dataset.k = chave;
      bar.innerHTML = `<button type="button" class="pri larga" id="vivoPular">${G.partida.tipo === "copa" ? "Pular para o fim da fase" : "Pular para o fim do playoff"}</button>`;
    }
    return;
  }
  const V = G.partida, P = minhaPartida(G), m = V.min, d = V.B.includes(P) ? "B" : "A", l = ladoDe(P, G.clube), L = P.L[l];
  const disp = P.penK != null && P.pen;  // na disputa, o placar das cobranças fica nas bolinhas, logo abaixo
  if ($("estAdv")) $("estAdv").textContent = EST[estDe(P.L[ladoDe(P, G.clube) === "h" ? "a" : "h"])].n;
  const kpo = V.tipo === "playoff" && G.po ? G.po.conf.findIndex(c => c.includes(P.h)) : -1, hiPo = kpo >= 0 ? G.po.conf[kpo][0] : null;
  const agPo = kpo >= 0 && G.po.perna === 1 ? ` · agregado ${G.po.ag[kpo][0] + (P.h === hiPo ? P.gh : P.ga)} × ${G.po.ag[kpo][1] + (P.h === hiPo ? P.ga : P.gh)}` : "";
  $("vivoPl").innerHTML = painelLed(P, `${V.rot}${V.tipo === "copa" ? (P.pi ? ` · agregado ${P.pi[0] + P.gh} × ${P.pi[1] + P.ga}` : "") : V.tipo === "playoff" ? agPo : ` · Série ${d}`}${P.cl ? ` · ${P.cl}` : ""}`, disp, m); ajustarLed();
  $("vivoSt").innerHTML = m > 0 && P.st ? estatHTML(P, true) : "";
  $("vivoPen").innerHTML = disp ? disputaHTML(P) : "";
  narrarVivo(P, m);
  const adv = l === "h" ? "a" : "h";
  { // ataque total e retranca: o fôlego de quem duela (seus atacantes × defensores deles, ou seus defensores × atacantes deles)
    const k = estDe(P.L[l]), at = k === "ataque", fa = folegoSetor(G, P.L[l], at ? "A" : "D"), fb = folegoSetor(G, P.L[adv], at ? "D" : "A");
    $("estFol").textContent = (at || k === "retranca") && fa != null && fb != null ? `Fôlego: ${at ? "seu ataque" : "sua defesa"} ${Math.round(fa)}% × ${at ? "defesa" : "ataque"} deles ${Math.round(fb)}%` : "";
  }
  $("vivoRel").style.width = m / 90 * 100 + "%"; $("vivoRel").parentElement.setAttribute("aria-valuenow", m);
  $("vivoEv").innerHTML = P.ev.length ? eventos(P) : '<p class="muted" style="padding:10px 14px;margin:0">Nada ainda.</p>';
  // os botões só são refeitos quando a situação muda (pausa, intervalo, trocas feitas): recriar o botão a cada minuto fazia o toque
  // em "Pausar" se perder no celular
  const vel = `<button type="button" id="vivoVel" aria-label="Velocidade do jogo: ${G.vel || 1} vezes">${G.vel || 1}x</button>`;
  const trocas = `<button type="button" id="vivoTrocas">Trocas ${L.sub}/${SUB.max}</button>`, pular = `<button type="button" id="vivoPular">Pular ao fim</button>${vel}`;
  const chave = `${vv.pausa}|${m === 0}|${L.sub}|${G.vel || 1}|${!!disp}`, bar = $("vivoTools");
  if (bar.dataset.k !== chave) {
    bar.dataset.k = chave;
    bar.innerHTML = disp ? (vv.pausa ? `<button type="button" class="pri" id="vivoSeguir">Continuar</button>${vel}` : `<button type="button" class="pri" id="vivoDisp">Pular disputa</button>${vel}`)
      : vv.pausa === "lesao" ? `<p class="dica">Escolha quem entra no painel de trocas.</p>${pular}` : vv.pausa === "intervalo"
      ? `<button type="button" class="pri" id="vivoSeguir">Começar 2º tempo</button>${trocas}${pular}`
      : vv.pausa ? `<button type="button" class="pri" id="vivoSeguir">${m === 0 ? "Começar" : "Continuar"}</button>${trocas}${pular}`
      : `<button type="button" class="pri" id="vivoPausa">Pausar</button>${trocas}${pular}`;
  }
  $("vivoTroca").innerHTML = vv.painel ? trocaHTML(P, l) : "";
  $("vivoEsc").innerHTML = escalacoesHTML(P);
  for (const x of ["A", "B"]) if ($("vivo" + x)) { $("vivoT" + x).textContent = V.tipo === "copa" ? `Outros jogos da Copa · ${m}'` : `${x === d ? "Outros jogos" : "Jogos"} da Série ${x} · ${m}'`; $("vivo" + x).innerHTML = listaRes(V[x].filter(y => y !== P), m); }
}
// painel de substituição do técnico: entra jogador de qualquer posição, desde que o time mantenha o mínimo em campo
// (1 goleiro, 3 defensores e 2 meio-campistas); goleiro só troca com goleiro, a não ser na troca obrigatória do goleiro expulso
export function trocaHTML(P, l) {
  const L = P.L[l], m = G.partida.min, pode = podeTrocar(P, l, m), banc = banco(G, P, l);
  const lesionados = P.pend.filter(id => L.on.includes(id)), forcado = lesionados.length > 0, semGol = P.golPend != null;
  const POS = {G: "goleiro", D: "defensor", M: "meio-campista", A: "atacante"};
  const porPos = (x, y) => "GDMA".indexOf(papel(G, L, x)) - "GDMA".indexOf(papel(G, L, y)) || fe(G.P[y]) - fe(G.P[x]);
  const agora = idxLado(G, L), c0 = contar(G, L), form = c => `${c.D}-${c.M}-${c.A}`;
  const sinal = x => { const r = Math.round(x * 10) / 10, t = Math.abs(r).toFixed(1).replace(".", ","); return r > 0 ? `<b class="up">+${t}</b>` : r < 0 ? `<b class="dn">−${t}</b>` : "<b>=</b>"; };
  // como o time fica se este jogador entrar no lugar do selecionado
  // fôlego: o número fica em destaque, amarelo abaixo de 70% e vermelho abaixo de 50% (as mesmas faixas das barras da escalação)
  const fv = v => { const n = Math.round(v); return `fôlego <b class="fv${n < 50 ? " bx" : n < 70 ? " md" : ""}">${n}%</b>`; };
  const efeito = (sai, ent) => {
    const L2 = {...L, on: L.on.map(i => i === sai ? ent : i)}, ix = idxLado(G, L2), p = G.P[ent];
    const fo = p.s === "G" ? "" : `<span class="fo-b">${fv(L.en?.[ent] ?? 100)}${p.dg ? " · jogou há pouco" : ""}</span>`;
    return `<em class="prev">${fo}${form(contar(G, L2))} · ataque ${sinal(ix.att - agora.att)} · defesa ${sinal(ix.def - agora.def)}</em>`;
  };
  // mesmas linhas das escalações: posição, nome e força (toque para escolher)
  const linha = (p, attr, on, marcas = "", extra = "") => `<button type="button" ${attr}="${p.id}" aria-pressed="${on}">${psHTML(p, L.on.includes(p.id) && p.id === L.gol)}<span class="nm">${esc(p.n)}${p.hab.length ? ` <small>${p.hab.join("/")}</small>` : ""}${extra}</span><span class="mk">${marcas}<b>${p.f}</b></span></button>`;
  const expulso = semGol && L.fora.some(x => x[0] === P.golPend && x[1] === "vm");
  let h = `<div class="troca"><h3>${semGol ? (expulso ? "Goleiro expulso" : "Sem goleiro em campo") : forcado ? "Lesão: troca obrigatória" : intervalo(m) ? "Trocas no intervalo" : `Trocas no minuto ${m}`}</h3>`;
  h += `<p class="cont">Trocas: ${L.sub} de ${SUB.max} · paradas: ${L.par} de ${SUB.paradas}${intervalo(m) ? " · o intervalo não conta" : L.aberta ? " · esta parada já contou" : " · trocar agora gasta 1 parada"}.</p>`;
  h += `<p class="cont">Em campo: <b>${form(c0)}</b> · ataque <b>${Math.round(agora.att)}</b> · defesa <b>${Math.round(agora.def)}</b>. Mínimo: 1 goleiro, 3 defensores e 2 meio-campistas.</p>`;
  if (semGol) {
    // goleiro expulso (ou machucado sem reposição): troca obrigatória ou, sem troca, alguém vai para o gol
    const gk = G.P[P.golPend], oque = expulso ? "foi expulso" : "saiu machucado", gks = goleirosNoBanco(G, P, l);
    const ls = [...new Set(linhaLivre(G, L).concat(lesionados))].filter(id => L.on.includes(id) && G.P[id].s !== "G").sort(porPos);
    const marca = id => (P.pend.includes(id) ? "✚ " : "") + (P.am.includes(id) ? '<i class="cartao am"></i> ' : "");
    if (pode && gks.length && ls.length) {
      if (!ls.includes(vv.sel)) vv.sel = saiParaGoleiro(G, P, l);
      h += `<p style="margin:0 0 8px"><b>${esc(gk.n)}</b> ${oque}. Troca obrigatória: escolha o jogador de linha que sai e o goleiro que entra.</p>`;
      h += `<div class="gr"><h3>Sai</h3><div class="linhas">${ls.map(id => linha(G.P[id], "data-saig", id === vv.sel, marca(id) + (id === vv.sel ? "✓ " : ""))).join("")}</div></div>`;
      return h + `<div class="gr"><h3>Goleiro que entra no lugar de ${esc(G.P[vv.sel].n)}</h3><div class="linhas">${gks.map(p => linha(p, "data-entrag", false, "↑ ")).join("")}</div></div></div>`;
    }
    const motivo = !pode ? (L.sub >= SUB.max ? "você não tem mais trocas" : "as 3 paradas já foram usadas") : !gks.length ? "não há goleiro disponível no banco" : "não há jogador de linha para sair";
    const sug = improvisadoAuto(G, P, l), cand = candidatosGol(G, P, l).sort((x, y) => (y === sug) - (x === sug) || porPos(x, y));
    if (!cand.length) return h + `<p style="margin:0 0 8px"><b>${esc(gk.n)}</b> ${oque} e não há jogador de linha que possa ir para o gol: o time segue sem goleiro.</p><div class="tools"><button type="button" class="pri" id="vivoSemGol">Seguir sem goleiro</button></div></div>`;
    h += `<p style="margin:0 0 8px"><b>${esc(gk.n)}</b> ${oque} e ${motivo}. Escolha o jogador de linha que vai para o gol até o fim da partida.</p>`;
    return h + `<div class="gr"><h3>Vai para o gol</h3><div class="linhas">${cand.map(id => linha(G.P[id], "data-gol", false, (id === sug ? "sugerido · " : "") + marca(id) + "🧤 ")).join("")}</div></div></div>`;
  }
  if (forcado) {
    const p = G.P[lesionados[0]], ps = papel(G, L, p.id), temReserva = banc.some(x => trocaPermitida(G, L, p.id, x.id));
    const fica = (!pode ? " Você não tem mais trocas" : ps === "G" ? " Não há goleiro no banco" : " Ninguém no banco pode entrar no lugar dele") + ": o time segue com um a menos" + (ps === "G" ? " e um jogador de linha vai para o gol." : ".");
    h += `<p style="margin:0 0 8px"><b>${esc(p.n)}</b> se machucou e não pode continuar.${pode && temReserva ? " Escolha quem entra." : fica}</p>`;
    if (!(pode && temReserva)) return h + `<div class="tools"><button type="button" class="pri" id="vivoSem">Seguir com um a menos</button></div></div>`;
  } else if (!pode) return h + `<p style="margin:0">Você não tem mais trocas nesta partida.</p><div class="tools"><button type="button" id="vivoFechar">Fechar</button></div></div>`;
  // o improvisado no gol fica até o fim (só sai se se machucar)
  const emCampo = forcado ? lesionados : L.on.filter(id => id !== L.gol).sort(porPos);
  if (!emCampo.includes(vv.sel)) vv.sel = emCampo[0];
  const sel = G.P[vv.sel], ps = papel(G, L, vv.sel);
  const entram = banc.filter(x => trocaPermitida(G, L, vv.sel, x.id)).sort((x, y) => (x.s !== ps) - (y.s !== ps) || "GDMA".indexOf(x.s) - "GDMA".indexOf(y.s) || fe(y) * rendeFolego(L.en, y.id) - fe(x) * rendeFolego(L.en, x.id));
  const preso = ps !== "G" && c0[ps] <= MINIMO[ps];  // a posição dele está no mínimo: só entra alguém da mesma posição
  const regra = ps === "G" ? "Goleiro só troca com goleiro." : preso ? `Com ${qtd(c0[ps], ps)} em campo (${c0[ps] < MINIMO[ps] ? `o mínimo é ${MINIMO[ps]}` : "o mínimo"}), só entra ${POS[ps]} no lugar dele.` : "";
  const folego = id => G.P[id].s === "G" || papel(G, L, id) === "G" ? "" : `<em class="prev">${fv(L.en?.[id] ?? 100)}</em>`;
  h += `<div class="gr"><h3>Sai</h3><div class="linhas">${emCampo.map(id => linha(G.P[id], "data-sai", id === vv.sel, (P.am.includes(id) ? '<i class="cartao am"></i> ' : "") + (id === vv.sel ? "✓ " : ""), folego(id))).join("")}</div></div>`;
  // quem pode entrar, por posição (a mesma primeiro); com o efeito de cada um na formação, no ataque e na defesa
  const grupos = ["G", "D", "M", "A"].sort((x, y) => (x !== ps) - (y !== ps)).map(st => [st, entram.filter(p => p.s === st)]).filter(g => g[1].length);
  const lista = ps2 => ps2.map(p => linha(p, "data-entra", false, "↑ ", efeito(vv.sel, p.id))).join("");
  const cansado = ps !== "G" && (L.en?.[vv.sel] ?? 100) < 100;
  h += `<div class="gr"><h3>Entra no lugar de ${esc(sel.n)}</h3>${regra ? `<p class="cont">${regra}</p>` : ""}<p class="cont">Fôlego de quem está no banco e o efeito se entrar agora${intervalo(m) ? ", no intervalo" : `, aos ${m}'`}.${cansado ? ` ${esc(sel.n.split(" ")[0])} está com ${Math.round(L.en[vv.sel])}% de fôlego: quanto mais ele cansar, maior o ganho.` : ""}</p>${grupos.length ? grupos.map(([st, ps2]) => `<p class="gpos">${NOMES_POS[st][1][0].toUpperCase() + NOMES_POS[st][1].slice(1)}</p><div class="linhas">${lista(ps2.slice(0, 5))}</div>${ps2.length > 5 ? `<details><summary>Ver mais ${ps2.length - 5}</summary><div class="linhas">${lista(ps2.slice(5))}</div></details>` : ""}`).join("") : `<p class="muted" style="margin:0">Não há quem possa entrar no lugar dele.</p>`}</div>`;
  if (!forcado) h += `<div class="tools"><button type="button" id="vivoFechar">Fechar</button></div>`;
  return h + `</div>`;
}
// fim de uma troca obrigatória: segue para a próxima pendência ou deixa o jogo parado para o técnico continuar
export function obrigFeita(P) { vv.sel = P.pend[0] ?? null; if (!pendente(G)) { pausar("manual"); vv.painel = false; } }
// estatísticas da temporada, numa linha própria sob as informações do jogador
export function statsHTML(p) {
  const j = jogosTemp(p), g = (p.g || 0) + (p.kg || 0), as = (p.as || 0) + (p.ka || 0), ca = (p.ca || 0) + (p.kam || 0), cv = (p.cv || 0) + (p.kvm || 0), md = mediaNota(p);
  const c = (v, rot, tit, cls = "") => `<span class="c${cls}" title="${tit}"><b>${v}</b><small>${rot}</small></span>`;
  const cart = ca || cv ? `${ca ? `${ca}<i class="cartao am"></i>` : ""}${cv ? `${ca ? " " : ""}${cv}<i class="cartao vm"></i>` : ""}` : "0";
  return `<span class="sts">${c(j, "jogos", "jogos na temporada")}${c(md != null ? virg(md.toFixed(1)) : "–", "média", "média de notas no campeonato", md != null ? ` m-${faixaNota(md)}` : "")}` +
    `${c(g, "gols", "gols na temporada")}${c(as, "assist.", "assistências na temporada")}${c(cart, "cartões", `${ca} amarelo${ca === 1 ? "" : "s"} e ${cv} vermelho${cv === 1 ? "" : "s"} na temporada`)}</span>`;
}
