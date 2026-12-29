// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {JOGO} from "../marca.js";
import {NOMES} from "@dados";
import {BASE, EM, G, S} from "../estado.js";
import {ANO0, CLUBES, REPLAY_GOL} from "@jogo/motor/data/base";
import {ORDEM_REPLAYS, REPLAYS} from "@jogo/motor/comandos";
import {divDe, forcaTime} from "@jogo/motor/engine/temporada";
import {reais, virg1} from "@jogo/motor/engine/propostas";
import {doC} from "@jogo/motor/engine/pretemporada";
import {confTxt, posAtual} from "@jogo/motor/engine/diretoria";
import {naFase} from "@jogo/motor/engine/premios";
import {$, camisa, forcaXI, selo} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {temporadaTela, textoSerieCInicio} from "@jogo/motor/consultas";
import {linhasTopo} from "./render.js";
import {regrasHTML} from "./regras.js";
import {somLigado, temSom} from "./som.js";
import {colarCodigo, conta, destaquesTime, historicoHTML} from "./painel.js";
import {campanhaHTML} from "./campanha.js";
import {listaHTML, listaJogos} from "../save/jogos-salvos.js";

// ---------- diretoria: metas, confiança, demissão e convites ----------
export function metaStatus(D) {
  const d = divDe(G, G.clube), pos = posAtual(G, G.clube), jogou = (G.tab?.[G.clube]?.j || 0) > 0, C = G.copa;
  const liga = !jogou ? ["", "a começar"] : D.liga.pos ? [pos <= D.liga.pos ? "ok" : "no", `hoje ${pos}º`] : [pos <= 2 ? "ok" : pos <= 6 ? "md" : "no", `hoje ${pos}º${pos <= 2 ? " (acesso direto)" : pos <= 6 ? " (zona do playoff)" : ""}`];
  let copa = null;
  if (D.copa && C) {
    const fases = C.res.filter(r => r.jogos.some(j => j.h === G.clube || j.a === G.clube)), ult = fases[fases.length - 1], max = ult ? ult.fase : -1;
    const caiu = ult && !(() => { const j = ult.jogos.find(j => j.h === G.clube || j.a === G.clube); return (j.h === G.clube) === (j.gh > j.ga || (j.gh === j.ga && j.pen?.v === "h")); })();
    const chegou = C.campeao === G.clube || (caiu ? max >= D.copa.fase : max + 1 >= D.copa.fase);
    copa = chegou ? ["ok", C.campeao === G.clube ? "campeão" : "meta cumprida"] : caiu ? ["no", `caiu ${naFase(max)}`] : ["", "em disputa"];
  }
  const cx = G.cx[G.clube] ?? 0;
  return {liga, copa, fin: [cx >= 0 ? "ok" : "no", `caixa de ${reais(cx)}`]};
}
export function dirHTML() {
  const D = G.dir; if (!D) return "";
  const c = Math.round(D.conf), lv = c >= 70 ? "alto" : c >= 40 ? "medio" : c >= 20 ? "baixo" : "critico";
  const fim = G.fase === "fim" && G.resumo?.dir && G.resumo.temp === D.temp, R = fim ? G.resumo.dir : null, st = fim ? null : metaStatus(D);
  const item = (rot, txt, s) => `<li class="mt ${s[0]}"><span class="mi" aria-hidden="true">${s[0] === "ok" ? "✓" : s[0] === "no" ? "✗" : "•"}</span><span><b>${rot}:</b> ${esc(txt)}<small>${esc(s[1])}</small></span></li>`;
  const res = ok => ok ? ["ok", "cumprida"] : ["no", "não cumprida"];
  let h = `<section class="card sec dir"><h2>Diretoria</h2><div class="conf ${lv}"><div class="cf-n"><b>${c}</b><small>confiança da diretoria, de 100<br>${confTxt(c)}${!fim && D.ult ? ` · última rodada: ${D.ult > 0 ? "+" : ""}${virg1(D.ult)}` : ""}</small></div><i class="pb" style="--p:${c}%"></i></div>`;
  h += `<h3>Metas da temporada ${D.temp}</h3><ul class="metas">${item("Campeonato", D.liga.txt, fim ? res(R.liga) : st.liga)}${D.copa ? item(`${NOMES.copa}`, D.copa.txt, fim ? res(R.copa) : st.copa) : ""}${item("Finanças", D.fin.txt, fim ? res(R.fin) : st.fin)}</ul>`;
  h += `<p class="muted">A confiança sobe e desce com os resultados (contra o esperado pela força dos times), com a posição diante da meta e com o caixa. A partir da rodada 12, abaixo de 12, a diretoria demite. No fim da temporada, abaixo de 20, ela não renova; acima de 75, com a meta do campeonato cumprida, clubes maiores podem fazer convites.</p>`;
  if (G.conv?.length && G.fase === "fim") h += `<h3>Convites</h3><p>Pela boa temporada, ${G.conv.length === 1 ? "um clube quer" : "estes clubes querem"} você como técnico. Aceitando, você começa a pré-temporada no clube novo; os convites valem até você seguir para a pré-temporada.</p>${G.conv.map(ofertaClube).join("")}`;
  return h + `</section>`;
}
// um clube que oferece o cargo: camisa, divisão, posição, força do time e caixa
export function ofertaClube(s) {
  const d = divDe(G, s), p = posAtual(G, s);
  return `<div class="ofc"><span class="ofc-c">${camisa(s, "sw", null, {detalhes: true})}</span><span class="nm"><b>${esc(nomeC(s))}</b><small>Série ${d}${(G.tab?.[s]?.j || 0) ? ` · ${p}º lugar` : ""} · força ${virg1(forcaTime(G, s))} · caixa de ${reais(G.cx[s] ?? 0)}</small></span><button type="button" class="pri" data-assume="${s}">Assumir</button></div>`;
}
// demitido: a escolha do clube novo (o jogo só continua depois dela)
export function pDem() {
  const X = G.dem;
  $("painel").innerHTML = `<section class="card sec dem"><h2>Você foi demitido</h2><p>${X.quando === "meio" ? `Depois da rodada ${X.rod}, a diretoria ${esc(doC(X.de))} perdeu a confiança no seu trabalho (${X.conf} de 100) e encerrou o contrato.` : X.quando === "queda" ? `Com a queda para a Série C, a diretoria ${esc(doC(X.de))} encerrou o seu contrato: o clube passa a temporada ${X.temp + 1} fora das competições.` : `A diretoria ${esc(doC(X.de))} decidiu não renovar o seu contrato depois da temporada ${X.temp} (confiança de ${X.conf} de 100).`}</p>` +
    `<p>Estes clubes querem você como técnico. Escolha um para continuar${X.quando === "meio" ? " a temporada" : ""}:</p>${X.ofs.map(ofertaClube).join("")}<p class="muted">No clube novo, a diretoria define metas de acordo com o elenco e a posição de hoje, e a confiança recomeça em 60.</p></section>`;
}

// a cena do gol na partida ao vivo: em todos os gols, só nos do seu time ou em nenhum (a base diz se o jogo tem replay)
const opcaoSom = () => temSom ? `<label class="orep"><span>Som</span><select id="somSel"><option value="1"${somLigado() ? " selected" : ""}>Ligado</option><option value="0"${somLigado() ? "" : " selected"}>Desligado</option></select></label><p class="muted" style="margin:0">A torcida, a bola e o apito durante a partida ao vivo. Vale para este aparelho; na partida, o botão do alto-falante faz o mesmo.</p>` : "";
const opcaoReplay = () => REPLAY_GOL ? `<label class="orep"><span>Replay</span><select id="repSel">${ORDEM_REPLAYS.map(k => `<option value="${k}"${(G.rep || 0) === k ? " selected" : ""}>${REPLAYS[k]}</option>`).join("")}</select></label><p class="muted" style="margin:0">A jogada do gol, com as camisas no campinho, durante a partida ao vivo; com as grandes chances, também a defesa do goleiro, a bola na trave, a chance perdida e a bola tirada em cima da linha. Um toque na cena pula; na velocidade 4x ela não aparece.</p><label class="orep"><span>Campinho ao vivo</span><select id="campoSel"><option value="1"${G.semCampo ? "" : " selected"}>Ligado</option><option value="0"${G.semCampo ? " selected" : ""}>Desligado</option></select></label><p class="muted" style="margin:0">O campo inteiro abaixo do placar, com os 22 em campo, a bola e os cartões, lesões e trocas do momento. Mostra quem tem a posse e quem pressiona; os lances entre os gols são ilustrativos.</p>` : "";

export function pCar() {
  let h = `<section class="pn sec"><h2>Temporada ${temporadaTela(G)}</h2>${G.camp.some(c => c.r) ? `<div class="camp" aria-label="Resultados da temporada">${G.camp.filter(c => c.r).map(c => `<span class="${c.r}" title="${esc((c.casa ? "x " : "@ ") + nomeC(c.adv))} ${c.gp}-${c.gc}">${c.r}</span>`).join("")}</div><p class="muted">${conta(G.camp.filter(c => c.r === "V").length, "vitória", "vitórias")}, ${conta(G.camp.filter(c => c.r === "E").length, "empate", "empates")} e ${conta(G.camp.filter(c => c.r === "D").length, "derrota", "derrotas")}.</p>` : '<p class="muted">Nenhum jogo ainda.</p>'}${destaquesTime()}</section>`;
  // tela grande, uma faixa por vez: diretoria e temporada lado a lado; campanha; histórico; opções; como jogar
  h = `<div class="lin">${dirHTML()}${h}</div>` + campanhaHTML();
  h += historicoHTML();
  h += `<details class="pn sec regrasd"><summary><h2>Como jogar</h2><span class="muted">regras do jogo</span></summary>${regrasHTML()}</details>`;
  // opções: em tela grande, salvar e abrir à esquerda; código, importação e créditos à direita
  h += `<section class="sec card opc"><h2>Opções</h2><div class="opc-a"><p class="cid">Carreira <b>${esc(G.cid || "")}</b></p><p class="muted" id="stSalvo" role="status" style="margin:4px 0 0">${esc(S.statusSalvo)}</p>
  <div class="tools"><button type="button" class="pri" id="salvarJogo">Salvar jogo</button><button type="button" id="abrirLista" aria-expanded="${S.listaVis}">Abrir jogo salvo</button><button type="button" id="trocar">Novo jogo / trocar de clube</button></div>
  <p class="muted" style="margin:0">Salvar jogo guarda esta carreira na lista de jogos salvos e no arquivo “${esc(JOGO.arquivo)} ${esc(G.cid || "")}.json” do aparelho (para abrir na outra versão ou em outro aparelho); salvar de novo substitui os dois. O botão com o disquete, ao lado do Jogar, faz o mesmo de qualquer aba. Abrir outro jogo ou começar um novo guarda antes o atual na lista.</p>
  <p id="jogoMsg" class="muted" role="status" style="margin:0"></p>${S.listaVis ? listaHTML() : ""}</div><div class="opc-b">${opcaoSom()}${opcaoReplay()}
  <details><summary>Usar um código em vez do arquivo</summary><p class="muted" style="margin:0 0 8px">O código é um texto longo: copie tudo, sem cortar, e cole na outra versão.</p>
    <div class="tools"><button type="button" id="expGerar">Gerar código do jogo</button><button type="button" id="expCopiar" disabled>Copiar código</button></div>
    <textarea id="expTxt" readonly spellcheck="false" placeholder="O código aparece aqui."></textarea>
    <h3 class="sec" style="font-size:17px">Carregar um código</h3>${colarCodigo}</details>
  <details><summary>Importar elencos (CSV da página de força)</summary><p>Cole aqui o resultado copiado na página “Força dos elencos ${ANO0}” (botão “Copiar resultado”). Um novo jogo começa com esses elencos.</p><textarea id="imp" spellcheck="false"></textarea><div class="tools"><button type="button" id="importar">Usar estes elencos</button><span id="impMsg" class="muted"></span></div></details>
  <p class="cred">${NOMES.txt.cred}</p></div></section>`;
  $("painel").innerHTML = h;
}
export function inicio() {
  const lista = d => Object.values(CLUBES).filter(c => c.d === d).map(c => ({...c, x: forcaXI(BASE, c.s)})).sort((a, b) => b.x - a.x);
  let h = `<section class="sec"><h2 class="titulo">Escolha seu clube</h2>${JOGO.intro ? `<p style="margin:6px 0 0">${esc(JOGO.intro)}</p>` : ""}${EM.salvoIncompat && !S.trocando ? '<p class="aviso">Os elencos foram atualizados e o jogo salvo anterior, de uma versão mais antiga, não pode continuar: escolha um clube para começar de novo.</p>' : ""}<p class="muted" style="margin:6px 0 0">O selo mostra a força média do time titular.${S.trocando ? " Começar um novo jogo substitui o progresso atual." : ""}</p>` +
    `<details class="carregar"${listaJogos().length ? " open" : ""}><summary>Já tem um jogo? Abra um jogo salvo</summary>${S.trocando ? `<p class="muted" style="margin:0">O jogo atual fica guardado na lista antes de abrir outro.</p>` : ""}` +
    `<p id="jogoMsg" class="muted" role="status" style="margin:0"></p>${listaHTML()}<details class="cod"><summary>Tenho um código em vez do arquivo</summary>${colarCodigo}</details></details>`;
  for (const d of ["A", "B"]) h += `<h3 class="serie">Série ${d}</h3><div class="clubes">${lista(d).map(c => `<button type="button" class="cb" data-c="${c.s}" aria-pressed="${S.escolha === c.s}">${camisa(c.s)}<span${!/[ -]/.test(c.n) && c.n.length > 10 ? ' class="lg"' : ""}>${esc(c.n)}</span>${selo(c.x)}</button>`).join("")}</div>`;
  if (textoSerieCInicio()) h += `<p class="muted serie-c">${esc(textoSerieCInicio())}</p>`;
  h += `</section><div class="barra"><button type="button" class="pri" id="comecar"${S.escolha ? "" : " disabled"}>${S.escolha ? "Começar com " + esc(nomeC(S.escolha)) : "Toque em um clube"}</button>${S.trocando ? '<button type="button" id="voltar">Voltar ao jogo atual</button>' : ""}</div>`;
  $("painel").innerHTML = h;
}
// cabeçalho da tela de regras: o clube escolhido, antes de o jogo existir
export function topoPrevia(s) {
  const c = CLUBES[s], h = $("topo");
  h.style.setProperty("--c1", c.c1); h.style.setProperty("--c2", c.c2);
  $("tCamisa").innerHTML = camisa(s, "camisa"); $("tNome").textContent = c.n;
  linhasTopo([`Série ${c.d} de ${ANO0}`, `Força ${forcaXI(BASE, s)}`, "Antes do primeiro apito"]);
}
// entre a escolha do clube e o primeiro jogo: todas as regras, uma a uma
export function telaRegras() {
  $("painel").innerHTML = `<section class="sec"><h2 class="titulo">Como funciona</h2><p class="muted" style="margin:6px 0 0">Antes do primeiro apito, veja as regras do jogo. Elas também ficam na aba Carreira.</p>${regrasHTML()}</section>` +
    `<div class="barra"><button type="button" class="pri" id="regrasOk">Começar com ${esc(nomeC(S.regrasDe))}</button><button type="button" id="regrasVolta">Trocar de clube</button></div>`;
}
