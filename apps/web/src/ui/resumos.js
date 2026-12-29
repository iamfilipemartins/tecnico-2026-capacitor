// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FINAL_COPA, NOMES} from "@dados";
import {G} from "../estado.js";
import {temHab} from "@jogo/motor/data/base";
import {capitaoAuto} from "@jogo/motor/engine/partida";
import {divDe} from "@jogo/motor/engine/temporada";
import {elencoDe, ultimoAno} from "@jogo/motor/engine/mercado";
import {OBJ_TXT, PAT_BONUS, PAT_TIPOS} from "@jogo/motor/engine/patrocinio";
import {artC, doC} from "@jogo/motor/engine/pretemporada";
import {notaBatedor} from "@jogo/motor/engine/lances";
import {COPA, diaCopa, finalCopa} from "@jogo/motor/engine/copa";
import {confTxt} from "@jogo/motor/engine/diretoria";
import {copaCampanha} from "@jogo/motor/engine/premios";
import {$, camisa, camisaGoleiro, kitNoJogo, sw, swJogo} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {eventos, placar, psHTML} from "./render.js";
import {eventosNarrados} from "./narrador.js";
import {lancesDe, reverHTML} from "./rever.js";
import {meuJogo} from "./regras.js";
import {balancoHTML, mi} from "./mercado.js";
import {conta, nomeCurto, pubHTML} from "./painel.js";
import {MESES_L} from "./calendario.js";
import {ofertaClube} from "./diretoria.js";
import {capEsc as capEscDe, faixaNota, mediaNota as mediaNotaDe, virg} from "@jogo/motor/consultas";

// ---------- v40: estatísticas da partida, notas, manchetes, Copa, prêmios e histórico ----------
export {virg, faixaNota};
// estatísticas do jogo: posse, finalizações, no alvo, chances claras, pênaltis e cartões (mandante à esquerda)
export function estatHTML(j, vivo) {
  const S = j.st; if (!S) return "";
  const tot = S.h.pos + S.a.pos, ph = tot ? Math.round(100 * S.h.pos / tot) : 50, pr = S.pr != null ? Math.round(100 * S.pr) : null;
  const cart = (l, t) => j.ev.filter(e => e[3] === l && e[1] === t).length;
  const linha = (rot, a, b) => `<div class="sl"><b>${a}</b><span>${rot}</span><b>${b}</b></div>`;
  return `<div class="stt" aria-label="Estatísticas da partida">${linha("Posse de bola", ph + "%", 100 - ph + "%")}<i class="pb" style="--p:${ph}%"></i>${vivo && pr != null ? `<div class="sl rc"><b>${pr}%</b><span>últimos 10 minutos</span><b>${100 - pr}%</b></div>` : ""}` +
    linha("Finalizações", S.h.fin, S.a.fin) + linha("No alvo", S.h.alvo, S.a.alvo) + linha("Chances claras", S.h.ch, S.a.ch) +
    (S.h.pen + S.a.pen ? linha("Pênaltis", S.h.pen, S.a.pen) : "") +
    linha("Cartões", `${cart("h", "am")}<i class="cartao am"></i> ${cart("h", "vm")}<i class="cartao vm"></i>`, `${cart("a", "am")}<i class="cartao am"></i> ${cart("a", "vm")}<i class="cartao vm"></i>`) + `</div>`;
}
// nota do jogo (0 a 10) com a cor da faixa
export const notaHTML = (n, craque) => `<span class="f nt n-${faixaNota(n)}${craque ? " cq" : ""}" title="${craque ? "craque do jogo · " : ""}nota ${virg(n.toFixed(1))}">${virg(n.toFixed(1))}</span>`;
// legenda das cores das notas (embaixo das escalações do fim do jogo)
export const legendaNotas = () => `<div class="ntleg" aria-label="Cores das notas"><span>Notas</span>${[[8, "8+"], [7, "7"], [6.5, "6,5"], [6, "6"], [5, "5"], [4, "<5"]].map(([n, t]) => `<i class="nt n-${faixaNota(n)}">${t}</i>`).join("")}</div>`;
// craque do jogo: a maior nota (no empate, quem venceu)
export function craqueDe(j) {
  if (!j.nt) return null;
  const lado = id => j.L.h.ini.includes(id) || j.ev.some(e => e[1] === "sub" && e[3] === "h" && e[2] === id) ? "h" : "a", sg = Math.sign(j.gh - j.ga);
  return Object.entries(j.nt).map(([id, n]) => [+id, n]).sort((x, y) => y[1] - x[1] || ((lado(y[0]) === "h" ? sg : -sg) - (lado(x[0]) === "h" ? sg : -sg)))[0] || null;
}
// craque do jogo: camisa do clube (a de goleiro, se for o caso), nome, posição, nota em destaque e o que fez na partida
export function craqueHTML(j) {
  const c = craqueDe(j); if (!c) return "";
  const [id, nota] = c, p = G.P[id], ev = j.ev, pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const lado = j.L.h.ini.includes(id) || ev.some(e => e[1] === "sub" && e[3] === "h" && e[2] === id) ? "h" : "a", clube = lado === "h" ? j.h : j.a;
  const gols = ev.filter(e => e[1] === "gol" && e[2] === id), pen = gols.filter(e => e[5] === "pen").length, fal = gols.filter(e => e[5] === "fal").length;
  const ast = ev.filter(e => e[1] === "gol" && e[4] === id).length, defs = j.df?.[id] || 0, penDef = ev.filter(e => e[1] === "pp" && e[4] === id && e[5] === "def").length;
  const sofreu = lado === "h" ? j.ga : j.gh, entrou = ev.find(e => e[1] === "sub" && e[2] === id), saiu = ev.find(e => (e[1] === "sub" && e[4] === id) || ((e[1] === "vm" || e[1] === "les") && e[2] === id));
  const itens = [];
  if (gols.length) itens.push(["⚽", pl(gols.length, "gol", "gols") + (pen || fal ? ` (${[pen ? `${pen} de pênalti` : "", fal ? `${fal} de falta` : ""].filter(Boolean).join(", ")})` : "")]);
  if (ast) itens.push(["👟", pl(ast, "assistência", "assistências")]);
  if (penDef) itens.push(["🧤", pl(penDef, "pênalti defendido", "pênaltis defendidos")]);
  if (defs) itens.push(["🧤", pl(defs, "defesa difícil", "defesas difíceis")]);
  if (!sofreu && (p.s === "G" || p.s === "D")) itens.push(["", "sem sofrer gol"]);
  if (entrou) itens.push(["", `entrou aos ${entrou[0]}'`]); else if (saiu) itens.push(["", `saiu aos ${saiu[0]}'`]);
  const camisaC = p.s === "G" ? camisaGoleiro(clube, "sw cqsw", {numero: p.cam}) : camisa(clube, "sw cqsw", kitNoJogo(j.h, j.a, clube), {numero: p.cam});
  return `<div class="stt cqb"><small class="cql">Craque do jogo</small><div class="cqr">${camisaC}<div class="cqn"><b>${esc(p.n)}</b><span>${psHTML(p)}${esc(nomeC(clube))}</span></div>` +
    `<span class="nt n-${faixaNota(nota)} cqnt" title="nota ${virg(nota.toFixed(1))}"><i aria-hidden="true">★</i>${virg(nota.toFixed(1))}</span></div>` +
    (itens.length ? `<ul class="cqs">${itens.map(([ic, t]) => `<li>${ic ? `<span aria-hidden="true">${ic}</span>` : ""}${esc(t)}</li>`).join("")}</ul>` : "") + `</div>`;
}
// manchetes do fim da rodada
export const manchetesHTML = () => G.manch?.length ? `<section class="card manch sec"><h2>Manchetes da rodada</h2><ul>${G.manch.map(x => `<li><span aria-hidden="true">${x.ic}</span>${esc(x.t)}</li>`).join("")}</ul></section>` : "";
// A Copa na aba Tabela: campeão, próxima fase (o sorteio), resultados de cada fase e artilharia da Copa
export function copaHTML() {
  const C = G.copa;
  if (!C) return `<p class="muted">A ${NOMES.copa} começa na próxima temporada.</p>`;
  let h = "";
  if (C.campeao) h += `<div class="copac"><span aria-hidden="true">🏆</span><div><small>Campeão da ${NOMES.copa} ${G.temp}</small><b>${sw(C.campeao)}${esc(nomeC(C.campeao))}</b><span class="muted">Vice: ${esc(nomeC(C.vice))}</span></div></div>`;
  else {
    const eu = C.jogos.find(x => x.includes(G.clube)), vivo = C.fase === 0 ? C.diretos.includes(G.clube) || !!eu : C.vivos.includes(G.clube);
    const fin = finalCopa(C), sl = COPA.slots[C.fase], volta = !fin && C.perna === 1 && !!C.ida, ve = volta && eu ? [eu[1], eu[0]] : eu;
    h += `<p class="copa-st">${vivo ? (eu ? `Seu próximo jogo na Copa${fin ? "" : volta ? " (volta)" : " (ida)"}: <b>${esc(nomeC(ve[0]))} × ${esc(nomeC(ve[1]))}</b>.` : `O ${esc(nomeC(G.clube))} entra na segunda fase.`) : `O ${esc(nomeC(G.clube))} está fora da Copa (${esc(copaCampanha(G).toLowerCase())}).`}</p>`;
    h += `<h3 class="sec">${COPA.nomes[C.fase]} <span class="muted">· ${fin ? (d => `domingo, ${d.getDate()} de ${MESES_L[d.getMonth()].toLowerCase()}, no ${FINAL_COPA[0]} (${FINAL_COPA[2]}) · jogo único, sem outros jogos na semana`)(diaCopa(G.temp, sl[0])) : `ida depois da rodada ${sl[0]}, volta depois da ${sl[1]}`}</span></h3>`;
    if (volta) h += listaRes(C.jogos.map(([a, b], k) => ({h: a, a: b, gh: C.ida[k][0], ga: C.ida[k][1]}))) + `<p class="muted" style="margin-top:8px">Placares da ida. A volta é na casa do segundo time; empate no agregado vai para os pênaltis.</p>`;
    else h += `<ul class="res">${C.jogos.map(([a, b]) => `<li class="${a === G.clube || b === G.clube ? "eu" : ""}"><span class="h">${esc(nomeC(a))}${sw(a)}</span><span class="r">×</span><span>${sw(b)}${esc(nomeC(b))}</span></li>`).join("")}</ul>${fin ? "" : `<p class="muted" style="margin-top:8px">A ida é na casa do primeiro time; a volta, na do segundo.</p>`}`;
    if (C.fase === 0) h += `<p class="muted" style="margin-top:8px">Já classificados para a segunda fase: os 20 da Série A e ${C.diretos.filter(s => !G.div.A.includes(s)).map(s => esc(nomeC(s))).join(", ")}.</p>`;
  }
  for (const r of C.res.slice().reverse()) h += `<h3 class="sec">${COPA.nomes[r.fase]}</h3>${listaRes(r.jogos)}`;
  const art = Object.entries(C.art).map(([id, g]) => [G.P[id], g]).filter(x => x[0]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (art.length) h += `<h3 class="sec">Artilharia da Copa</h3><div class="tw"><table><tbody>${art.map(([p, g], i) => `<tr class="${p.c === G.clube ? "eu" : ""}"><td class="n pos">${i + 1}</td><td>${esc(p.n)}<br><span class="muted" style="font-size:13px">${sw(p.c)}${esc(nomeC(p.c))}</span></td><td class="n"><b>${g}</b> gol${g === 1 ? "" : "s"}</td></tr>`).join("")}</tbody></table></div>`;
  return h;
}
// prêmios da temporada (tela do fim da temporada): por série, com a seleção do campeonato
export function premiosHTML(R) {
  if (!R.premios) return "";
  const item = (rot, x, un) => x ? `<li><span class="muted">${rot}</span><div><b>${esc(x[0])}</b><small>${esc(nomeC(x[1]))}${x[2] != null ? ` · ${un(x[2])}` : ""}</small></div></li>` : "";
  const bloco = d => {
    const P = R.premios[d]; if (!P) return "";
    const POS = {G: "Goleiro", D: "Defesa", M: "Meio-campo", A: "Ataque"};
    const sel = ["G", "D", "M", "A"].map(s => { const xs = P.sel.filter(x => x[2] === s); return xs.length ? `<p><span class="muted">${POS[s]}:</span> ${xs.map(x => `${esc(x[0])} <small class="muted">(${esc(nomeC(x[1]))})</small>`).join(", ")}</p>` : ""; }).join("");
    return `<h3 class="sec">Prêmios da Série ${d}</h3><ul class="prem">${item("Craque", P.craque, v => "média " + virg(v.toFixed(2)))}${item("Revelação", P.rev, v => "média " + virg(v.toFixed(2)))}${item("Artilheiro", P.art, v => v + " gols")}${item("Garçom", P.gar, v => v + " assistências")}</ul>${sel ? `<div class="selc"><b>Seleção do campeonato</b>${sel}</div>` : ""}`;
  };
  return bloco(R.div) + bloco(R.div === "A" ? "B" : "A");
}
// cobradores (aba Escalação): pênaltis e faltas; automático = o melhor batedor em campo
// capitão da escalação: o escolhido (se for titular) ou o automático
export const capEsc = () => capEscDe(G);
export function cobradoresHTML() {
  const ids = G.esc.filter(id => G.P[id] && G.P[id].s !== "G").sort((x, y) => notaBatedor(G.P[y]) - notaBatedor(G.P[x]));
  const auto = ids[0] != null ? nomeCurto(G.P[ids[0]].n) : "";
  const sel = (id, tipo, rot) => `<span class="par"><label for="${id}">${rot}</label><select id="${id}"><option value="">Auto${auto ? ` · ${esc(auto)}` : ""}</option>${ids.map(x => `<option value="${x}"${G.cob?.[tipo] === x ? " selected" : ""}>${esc(nomeCurto(G.P[x].n))}${temHab(G.P[x], "Fin") ? " · Fin" : ""}</option>`).join("")}</select></span>`;
  const xi = G.esc.filter(id => G.P[id]), capA = xi.length ? capitaoAuto(G, xi) : null, ord = G.cob?.ord || [];
  const capSel = `<span class="par"><label for="capSel">Capitão</label><select id="capSel"><option value="">Auto${capA != null ? ` · ${esc(nomeCurto(G.P[capA].n))}` : ""}</option>${xi.map(x => `<option value="${x}"${G.cap === x ? " selected" : ""}>${esc(nomeCurto(G.P[x].n))}</option>`).join("")}</select></span>`;
  const ordSel = [0, 1, 2, 3, 4].map(i => `<span class="par"><label for="ord${i}">${i + 1}º</label><select id="ord${i}"><option value="">Auto</option>${xi.map(x => `<option value="${x}"${ord[i] === x ? " selected" : ""}>${esc(nomeCurto(G.P[x].n))}</option>`).join("")}</select></span>`).join("");
  return `<div class="tat-sel cob">${sel("cobPen", "pen", "Pênaltis")}${sel("cobFal", "fal", "Faltas")}${capSel}</div>` +
    `<details class="ordpen"><summary>Ordem na disputa de pênaltis</summary><div class="tat-sel ord">${ordSel}</div><p class="muted">Quem não estiver em campo é pulado; depois dos escolhidos, batem os melhores finalizadores.</p></details>`;
}
// média de notas na temporada (campeonato)
export const mediaNota = p => mediaNotaDe(G, p);
// embaixo do placar: no confronto da Copa, a ida e a volta; no jogo da volta, o agregado; e os pênaltis
export const notasRes = j => [...(j.legs ? [`ida ${j.legs[0][0]}-${j.legs[0][1]}`, `volta ${j.legs[1][0]}-${j.legs[1][1]}`] : j.pi && j.gh != null ? [`agr. ${j.pi[0] + j.gh}-${j.pi[1] + j.ga}`] : j.agr ? [`agr. ${j.agr[0]}-${j.agr[1]}`] : []), ...(j.pen ? [`pên. ${j.pen.h}-${j.pen.a}`] : [])];
export const listaRes = (js, agora) => `<ul class="res">${js.map(j => { const ns = notasRes(j), cl = [j.h === G.clube || j.a === G.clube ? "eu" : "", ns.length ? "lpen" : "", agora != null && j.ev?.some(e => e[1] === "gol" && e[0] >= agora - 2) ? "gol" : ""].filter(Boolean).join(" ");
  return `<li${cl ? ` class="${cl}"` : ""}><span class="h">${esc(nomeC(j.h))}${swJogo(j.h, j.a, j.h)}</span><span class="r${ns.length ? " rp" : ""}">${j.gh} × ${j.ga}${ns.map(t => `<small>${t}</small>`).join("")}</span><span>${swJogo(j.h, j.a, j.a)}${esc(nomeC(j.a))}</span></li>`; }).join("")}</ul>`;
// playoff da Série B: o placar somado de cada confronto e quem sobe (empate no placar somado classifica o mais bem colocado:
// não há pênaltis). Depois da ida, diz como a volta se decide; depois da volta, quem subiu e por quê
export const POS_PO = [[3, 6], [4, 5]];
export function poHTML() {
  const po = G.po; if (!po || !G.ult || !/^Playoff/.test(G.ult.rot) || po.perna < 1) return "";
  const fim = po.perna >= 2, k0 = po.conf.findIndex(c => c.includes(G.clube));
  const linha = ([hi, lo], k) => {
    const [aH, aL] = po.ag[k], [ph, pl] = POS_PO[k], eu = k === k0;
    const txt = !fim ? `Depois da ida. A volta é na casa ${doC(hi)} (${ph}º); empate no placar somado classifica ${artC(hi)}, mais bem colocado. Não há pênaltis.`
      : aH === aL ? `Empate no placar somado: sobe ${artC(hi)}, mais bem colocado na Série B (${ph}º contra ${pl}º). Não há pênaltis.`
      : `Sobe ${artC(po.venc[k])}, que fez mais gols nos dois jogos.`;
    return `<li${eu ? ' class="eu"' : ""}><p>${sw(hi)}${esc(nomeC(hi))} <b>${aH} × ${aL}</b> ${esc(nomeC(lo))}${sw(lo)}</p><p class="muted">${esc(txt)}</p></li>`;
  };
  const meu = k0 >= 0 && fim ? (po.venc[k0] === G.clube ? `<p class="po-r ok"><b>${esc(nomeC(G.clube))} conquistou o acesso à Série A!</b></p>` : `<p class="po-r no"><b>${esc(nomeC(G.clube))} não subiu.</b></p>`) : "";
  return `<section class="bloco sec po"><h2>Playoff de acesso</h2><div class="card">${meu}<ul class="pol">${po.conf.map(linha).join("")}</ul></div></section>`;
}
// no resumo da temporada: como foi o playoff do seu clube
export function poResumo(R) {
  const po = R.po; if (!po || (G.ult && /^Playoff/.test(G.ult.rot))) return "";  // logo depois do playoff, o quadro do placar somado já está na tela
  const k = po.conf.findIndex(c => c.includes(R.clube ?? G.clube)); if (k < 0) return "";
  const [hi, lo] = po.conf[k], [aH, aL] = po.ag[k], subiu = po.venc[k] === (R.clube ?? G.clube), [ph, pl] = POS_PO[k];
  return `<p>Playoff de acesso: ${sw(hi)}${esc(nomeC(hi))} <b>${aH} × ${aL}</b> ${esc(nomeC(lo))}${sw(lo)} no placar somado. ${esc(aH === aL ? `Empate: subiu ${artC(hi)}, mais bem colocado (${ph}º contra ${pl}º).` : `Subiu ${artC(po.venc[k])}.`)}${subiu ? "" : ` <b>${esc(nomeC(R.clube ?? G.clube))} não subiu.</b>`}</p>`;
}
// finanças da temporada no resumo e os contratos que terminam (renove antes de seguir)
export function finHTML(R) {
  if (!R.fin) return "";
  const venc = G.fase === "fim" ? elencoDe(G, G.clube).filter(p => ultimoAno(G, p)) : [];
  const pb = R.pat?.bon == null ? (R.pat?.obj ? `<p>Bônus do patrocínio (${esc(R.pat.n)}, meta de ${OBJ_TXT[R.pat.obj]}): ${R.pat.bonus ? `<b>${mi(R.pat.bonus)}</b>` : "meta não cumprida"}.</p>` : "")
    : PAT_BONUS.has(R.pat.t) ? `<p>Bônus do patrocínio (${esc(R.pat.n)}, ${PAT_TIPOS[R.pat.t].toLowerCase()}): ${R.pat.bon ? `<b>${mi(R.pat.bon)}</b>` : "nenhum"}${R.pat.obj ? `; meta de ${OBJ_TXT[R.pat.obj]} ${R.pat.ok ? "cumprida" : "não cumprida"}` : R.pat.tit ? `; ${R.pat.ok ? "título conquistado" : "sem o título"}` : ""}.</p>` : "";
  return `<div class="finr"><h3 class="sec">Finanças</h3><p>Premiação pelo ${R.pos}º lugar${R.div === "B" && R.promovidos.includes(G.clube) ? " e pelo acesso" : ""}: <b>${mi(R.premio)}</b>.</p>${pb}<div class="tw">${balancoHTML(R.fin, R.fin.cx)}</div>` +
    (venc.length ? `<p class="aviso">${conta(venc.length, "contrato termina", "contratos terminam")} agora: ${esc(venc.sort((a, b) => b.ce - a.ce).slice(0, 6).map(p => p.n).join(", "))}${venc.length > 6 ? ` e mais ${venc.length - 6}` : ""}. Renove na aba Mercado antes de seguir para a próxima temporada (a resposta sai na hora), ou ${venc.length === 1 ? "ele vira agente livre" : "eles viram agentes livres"}.</p>` : "") + `</div>`;
}
// no resumo da temporada: as metas da diretoria, a confiança e os convites
export function dirResumoHTML(R) {
  if (!R.dir) return "";
  const m = (rot, txt, ok) => `<li class="mt ${ok ? "ok" : "no"}"><span class="mi" aria-hidden="true">${ok ? "✓" : "✗"}</span><span><b>${rot}:</b> ${esc(txt)}</span></li>`;
  return `<div class="dirr"><h3 class="sec">Diretoria</h3><ul class="metas">${m("Campeonato", R.dir.metas.liga, R.dir.liga)}${R.dir.metas.copa ? m(`${NOMES.copa}`, R.dir.metas.copa, R.dir.copa) : ""}${m("Finanças", R.dir.metas.fin, R.dir.fin)}</ul><p>Confiança da diretoria: <b>${R.dir.conf}</b> de 100 (${confTxt(R.dir.conf)}).${G.conv?.length && G.fase === "fim" ? ` Você recebeu ${G.conv.length === 1 ? "um convite" : `${G.conv.length} convites`}:` : ""}</p>${G.conv?.length && G.fase === "fim" ? G.conv.map(ofertaClube).join("") : ""}</div>`;
}
export function resumoHTML() {
  const R = G.resumo, rc = R.clube ?? G.clube, sub = R.div === "B" && R.promovidos.includes(rc), cai = R.div === "A" && R.rebaixados.includes(rc), caiC = !!R.sobemC && R.div === "B" && R.caemB.includes(rc);
    return `<section class="card sec"><h2>Temporada ${R.temp} encerrada</h2><p style="font-size:18px;margin:8px 0">${esc(nomeC(rc))} terminou em <b>${R.pos}º na Série ${R.div}</b> com ${R.pts} pontos.${sub ? " <b>Acesso à Série A!</b>" : cai ? " <b>Rebaixado para a Série B.</b>" : caiC ? " <b>Rebaixado para a Série C.</b>" : ""}</p>
    <p>Campeão da Série A: ${sw(R.campA)}<b>${esc(nomeC(R.campA))}</b> · Campeão da Série B: ${sw(R.campB)}<b>${esc(nomeC(R.campB))}</b></p>
    ${poResumo(R)}<p>Sobem: ${R.promovidos.map(s => sw(s) + esc(nomeC(s))).join(", ")}.<br>Caem da A: ${R.rebaixados.map(s => sw(s) + esc(nomeC(s))).join(", ")}.${R.sobemC ? `<br>Caem para a Série C (um ano fora das competições): ${R.caemB.map(s => sw(s) + esc(nomeC(s))).join(", ")}.<br>Voltam da Série C: ${R.sobemC.map(s => sw(s) + esc(nomeC(s))).join(", ")}.` : ""}</p>
    ${R.campC ? `<p>Campeão da ${NOMES.copa}: ${sw(R.campC)}<b>${esc(nomeC(R.campC))}</b>${R.copa ? ` · ${esc(nomeC(rc))} na Copa: ${esc(R.copa.toLowerCase())}` : ""}</p>` : ""}${dirResumoHTML(R)}${finHTML(R)}${premiosHTML(R)}<p class="muted">Antes da próxima temporada: as promessas crescem, a faixa de cada jogador se aproxima do nível do time, quem sobe ganha um pouco de força e quem cai perde um pouco, quem fez 40 anos renasce como jovem e abre a pré-temporada, com 10 dias de janela de transferências. Cartões e lesões zeram.</p></section>`;
}
// escalações dos dois times lado a lado: titulares, quem entrou, gols, cartões, lesões e trocas
// so ("h" ou "a"): só aquele time, para as colunas laterais da tela grande
export function escalacoesHTML(j, so) {
  if (!j.L) return "";
  const ordem = {G: 0, D: 1, M: 2, A: 3}, ev = j.ev, cq = craqueDe(j);
  const lado = l => {
    // quem foi improvisado no gol aparece entre os goleiros, como G (com a posição de origem embaixo)
    const imp = new Map(ev.filter(e => e[1] === "gk" && e[3] === l).map(e => [e[2], e[0]])), pos = id => imp.has(id) ? "G" : G.P[id].s;
    const s = l === "h" ? j.h : j.a, ini = [...j.L[l].ini].sort((x, y) => ordem[pos(x)] - ordem[pos(y)] || imp.has(x) - imp.has(y));
    const entrou = ev.filter(e => e[1] === "sub" && e[3] === l);
    const marcas = (id, ent) => {
      const t = [];
      if (ent) t.push('<b class="up" title="entrou">↑</b>');
      if (imp.has(id)) t.push(`<span title="no gol desde ${imp.get(id)}'">🧤</span>`);
      const g = ev.filter(e => e[1] === "gol" && e[2] === id).length; if (g) t.push("⚽" + (g > 1 ? "×" + g : ""));
      if (ev.some(e => e[1] === "am" && e[2] === id)) t.push('<i class="cartao am" title="amarelo"></i>');
      if (ev.some(e => e[1] === "vm" && e[2] === id)) t.push('<i class="cartao vm" title="vermelho"></i>');
      if (ev.some(e => e[1] === "les" && e[2] === id)) t.push("✚");
      if (ev.some(e => e[1] === "pp" && e[2] === id)) t.push('<span title="pênalti perdido">❌</span>');
      if (ev.some(e => e[1] === "sub" && e[4] === id)) t.push('<b class="dn" title="saiu">↓</b>');
      return `<span class="mk">${t.join(" ")}</span>`;
    };
    const li = (id, ent) => {
      const p = G.P[id], saiu = ev.some(e => (e[1] === "sub" && e[4] === id) || (e[1] === "vm" && e[2] === id));
      const fol = j.L[l].en && j.L[l].on?.includes(id) && p.s !== "G" && !imp.has(id) ? Math.round(j.L[l].en[id] ?? 100) : null;
      const barra = fol == null ? "" : `<i class="fol" title="fôlego ${fol}%" style="--f:${fol}%;--c:${fol >= 70 ? "var(--win)" : fol >= 50 ? "#e0b000" : "var(--loss)"}"></i>`;
      const mk = marcas(id, ent), l2 = barra + (mk === '<span class="mk"></span>' ? "" : mk);
      const nm = `<span class="nm" title="${esc(p.n)}"><span class="n">${esc(p.n.length > 11 ? nomeCurto(p.n) : p.n)}</span>${l2 ? `<span class="l2">${l2}</span>` : ""}</span>`;
      const ps = psHTML(p, imp.has(id)), f = j.nt && j.nt[id] != null ? notaHTML(j.nt[id], cq && cq[0] === id) : `<span class="f">${p.f}</span>`;
      return `<li class="${saiu ? "saiu" : ""}${ent ? " entrou" : ""}">${l === "h" ? ps + nm + f : f + nm + ps}</li>`;
    };
    return `<div class="time ${l}"><h3>${swJogo(j.h, j.a, s)}<span>${esc(nomeC(s))}</span></h3><ul>${ini.map(id => li(id)).join("")}</ul>` +
      (entrou.length ? `<div class="bx">Entraram</div><ul>${entrou.map(e => li(e[2], e[0])).join("")}</ul>` : "") + `</div>`;
  };
  return so ? `<div class="times um">${lado(so)}</div>` : `<div class="times">${lado("h")}${lado("a")}</div>`;
}
// aba Jogo depois do apito final: o seu jogo, as escalações e as rodadas da A e da B
export function pJogo() {
  let h = "";
  if (G.aviso) h += `<div class="aviso">${esc(G.aviso)}</div>`;
  const meu = meuJogo();
  // eventos do jogo e resumo da temporada: no celular, acima do placar como sempre; em tela grande, na coluna do meio
  const topoJogo = (meu ? eventosNarrados(meu) : "") + (G.fase === "fim" && G.resumo ? resumoHTML() : "");
  if (!meu) h += topoJogo;
  if (meu) {
    h += `<div class="vgrade">${meu.L ? `<aside class="vlado">${escalacoesHTML(meu, "h")}</aside>` : ""}<div class="vmeio">${topoJogo}<section class="bloco sec"><div class="placar">${placar(meu.h, meu.a, G.ult.rot + (meu.cl ? ` · ${meu.cl}` : ""), meu.gh, meu.ga, meu.pen ? `pên. ${meu.pen.h} × ${meu.pen.a}` : undefined)}${reverHTML(meu)}${eventos(meu, lancesDe(meu))}${estatHTML(meu)}${pubHTML(meu)}${craqueHTML(meu)}</div></section></div>${meu.L ? `<aside class="vlado">${escalacoesHTML(meu, "a")}</aside>` : ""}</div>`;
  }
  h += poHTML();
  if (meu && meu.L) h += `<section class="bloco sec vesc"><h2>Escalações</h2>${escalacoesHTML(meu)}</section>`;
  h += manchetesHTML();
  if (G.ult) {
    const d = divDe(G, G.clube), ordem = d === "A" ? ["A", "B"] : ["B", "A"];
    h += `<div class="voutros lin">`;
    if (G.ult.tipo === "copa") h += `<section class="bloco sec"><h2>${esc(G.ult.rot)}</h2>${listaRes(G.ult.A)}</section>`;
    else for (const x of ordem) if (G.ult[x].length) h += `<section class="bloco sec"><h2>${esc(G.ult.rot)} · Série ${x}</h2>${listaRes(G.ult[x])}</section>`;
    if (G.ult.copa) h += `<section class="bloco sec"><h2>${esc(G.ult.copa.rot)}</h2>${listaRes(G.ult.copa.jogos)}</section>`;
    h += `</div>`;
  }
  $("painel").innerHTML = h;
}
