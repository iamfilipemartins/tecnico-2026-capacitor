// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {G} from "../estado.js";
import {CLUBES} from "@jogo/motor/data/base";
import {idadeEm} from "@jogo/motor/engine/nucleo";
import {calendario, classificacao} from "@jogo/motor/engine/tabela";
import {divDe} from "@jogo/motor/engine/temporada";
import {ultimaTemp} from "@jogo/motor/engine/entressafra";
import {ECO, LIVRE, anoBase, anosContrato, cotaTV, elencoDe, folhaMes, insatisfeito, r1, r5, salMercado, ultimoAno, valorDe} from "@jogo/motor/engine/mercado";
import {janelaAberta, mapaElencos, movidos} from "@jogo/motor/engine/negociacao";
import {erroCompra, erroElenco, multaDe, quandoResposta, reais, salTxt, virg1} from "@jogo/motor/engine/propostas";
import {bilheteriaEst, custoClube, jogosTemp, participacao, quaseNaoJoga, semEspaco} from "@jogo/motor/engine/financas";
import {aoC, erroEmprestimo, pelo} from "@jogo/motor/engine/emprestimos";
import {noticiaMov} from "@jogo/motor/engine/manchetes";
import {SETORES, sw} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {psHTML} from "./render.js";
import {ORD_MERC, linhaMerc, mi, mv, ovPotHTML, potCarreira, salCurto, semAcento} from "./mercado.js";
import {conta} from "./painel.js";
import {negDe as negDeDe, temporadas} from "@jogo/motor/consultas";

// ---------- negociações: propostas enviadas (compras, contratações e renovações) e recebidas ----------
export const nmLinha = (p, txt) => `<span class="nm"><b>${esc(p.n)}</b><small>${txt}</small></span>`;
export {temporadas};
export function negHTML() {
  const xs = (G.neg || []).filter(x => x.st === "env" || x.st === "contra" || x.st === "acordo" || (x.tk === G.tick && (x.st === "rec" || x.st === "ok")));
  const os = G.ofertas || [], rs = G.resp && G.resp.tk === G.tick ? G.resp.xs : [];
  if (!xs.length && !os.length && !rs.length) return "";
  // acordos e propostas à espera de decisão primeiro
  const ordem = x => x.st === "acordo" ? 0 : x.st === "contra" ? 1 : x.st === "env" ? 3 : 2;
  xs.sort((a, b) => ordem(a) - ordem(b));
  let h = `<section class="gr sec mprop mneg"><h3>Negociações</h3>${rs.map(t => `<p class="resp">${esc(t)}</p>`).join("")}`;
  for (const x of xs) {
    if (x.t === "cede" || x.t === "pede") {
      const p = G.P[x.id], txt = x.st === "env" ? (x.t === "cede" ? `Oferecido por empréstimo até o fim da temporada. Resposta ${quandoResposta(G)}.` : `Pedido de empréstimo ${esc(aoC(x.c))} até o fim da temporada, com o salário pago por você. Resposta ${quandoResposta(G)}.`) : esc(x.msg || "");
      h += `<div class="prop st-${x.st}"><div class="prop-t">${psHTML(p)}${nmLinha(p, txt)}</div>${x.st === "env" ? `<div class="tools"><button type="button" data-rm="${x.k}">Cancelar</button></div>` : ""}</div>`;
      continue;
    }
    const p = G.P[x.id], cl = x.t === "compra" && x.c !== LIVRE, ct = x.t === "renova" ? Math.max(p.ct ?? 0, anoBase(G) - 1) + x.an : anoBase(G) - 1 + x.an;
    const termos = `${cl ? `${reais(x.v)} + ` : ""}${salTxt(x.sal)}${x.t === "renova" && !x.an ? ", mesmo contrato" : `, até ${ct}`}`;
    const quem = x.t === "renova" ? "Renovação" : cl ? `Proposta ao ${esc(nomeC(x.c))}` : "Proposta (sem clube)";
    let txt, bt = "";
    if (x.st === "env") { txt = `${quem}: ${termos}. Resposta ${quandoResposta(G)}.`; bt = `<button type="button" data-rm="${x.k}">Cancelar</button>`; }
    else if (x.st === "acordo") {
      txt = `<b>${esc(x.msg || "Acordo fechado.")}</b> ${cl ? `${reais(x.v)} ao ${esc(nomeC(x.c))}, ` : ""}salário de ${salTxt(x.sal)}, até ${ct}. Confirme para contratar ${x.ate > 1 ? "até a próxima resposta" : "agora: o acordo vence a seguir"}.`;
      bt = `<button type="button" class="pri" data-conf="${x.k}">Confirmar contratação</button><button type="button" data-rm="${x.k}">Cancelar</button>`;
    }
    else if (x.st === "contra") {
      txt = `${esc(x.msg || "")} Sua proposta: ${termos}.`;
      const novos = [x.cv !== x.v && cl ? reais(x.cv) : "", x.cs !== x.sal ? `${salCurto(x.cs)}/mês` : ""].filter(Boolean).join(" + ");
      bt = `<button type="button" class="pri" data-acc="${x.k}">Aceitar ${novos}</button><button type="button" data-nova="${x.k}">Nova proposta</button><button type="button" data-rm="${x.k}">Desistir</button>`;
    }
    else txt = esc(x.msg || "");
    h += `<div class="prop st-${x.st}"><div class="prop-t">${psHTML(p)}${nmLinha(p, txt)}</div>${bt ? `<div class="tools">${bt}</div>` : ""}</div>`;
  }
  os.map((o, k) => [o, k]).sort((a, b) => (b[0].st === "aceita") - (a[0].st === "aceita") || (a[0].t === "emp") - (b[0].t === "emp") || a[0].id - b[0].id).forEach(([o, k]) => {
    const p = G.P[o.id], v = valorDe(G, p), lst = (G.lst || []).includes(p.id);
    let txt, bt = "";
    if (o.t === "emp") {
      txt = `${sw(o.clube)}<b>${esc(nomeC(o.clube))}</b> (Série ${divDe(G, o.clube)}) pede o empréstimo até o fim da temporada · ${o.tit ? "deve ser titular" : "entraria de vez em quando"} · paga o salário${o.taxa ? ` e <b>${reais(o.taxa)}</b> de taxa` : ""}`;
      bt = `<button type="button" class="pri" data-of="${k}:aceitar">Emprestar</button><button type="button" data-of="${k}:recusar">Recusar</button>`;
    }
    else if (o.st === "pedi") txt = `Você pediu ${reais(o.pv)} ao ${esc(nomeC(o.clube))}, que tinha oferecido ${reais(o.v)}. Resposta ${quandoResposta(G)}.`;
    else if (o.st === "aceita") {
      txt = `${sw(o.clube)}<b>${esc(nomeC(o.clube))} aceitou pagar ${reais(o.v)}</b>, o que você pediu. Confirme a venda ou cancele (o acordo vale até a próxima resposta).`;
      bt = `<button type="button" class="pri" data-of="${k}:aceitar">Confirmar venda</button><button type="button" data-of="${k}:recusar">Cancelar</button>`;
    }
    else {
      txt = `${sw(o.clube)}${esc(nomeC(o.clube))} ${o.st === "ultima" ? "sobe para" : "oferece"} <b>${reais(o.v)}</b>${o.st === "ultima" ? " (última oferta)" : ""} · valor ${reais(v)}${lst ? " · está na sua lista de negociáveis" : ""}`;
      const pedir = o.st === "nova" ? `<select id="pm-${k}" aria-label="Quanto pedir">${[1.1, 1.2, 1.3, 1.5].map(f => `<option value="${r1(o.v * f)}">${reais(r1(o.v * f))}</option>`).join("")}</select><button type="button" data-pedir="${k}">Pedir</button>` : "";
      bt = `<button type="button" class="pri" data-of="${k}:aceitar">Aceitar</button>${pedir}<button type="button" data-of="${k}:recusar">Recusar</button>`;
    }
    h += `<div class="prop st-${o.st}"><div class="prop-t">${psHTML(p)}${nmLinha(p, txt)}${ovPotHTML(p)}</div>${bt ? `<div class="tools">${bt}</div>` : ""}</div>`;
  });
  return h + `</section>`;
}
// seletores da proposta: valor (a partir do valor de mercado), salário (a partir do de mercado) e duração
export function selValor(p, pre) {
  const v = valorDe(G, p), base = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.5, 1.75, 2, 2.5].map(k => r1(v * k));
  const vals = [...new Set(base.concat(pre != null ? [pre] : []))].filter(x => x > 0).sort((a, b) => a - b), sel = pre ?? r1(v);
  return `<select id="pV">${vals.map(x => `<option value="${x}"${x === sel ? " selected" : ""}>${reais(x)}${x === pre ? " (pedem)" : x === r1(v) ? " (valor)" : ""}</option>`).join("")}</select>`;
}
export function selSal(id, p, pre) {
  const sm = salMercado(G, p), cur = p.c !== LIVRE ? p.sal || 0 : 0, base = [0.8, 0.9, 1, 1.1, 1.2, 1.35, 1.5, 1.75].map(k => r5(sm * k));
  const vals = [...new Set(base.concat(cur ? [cur] : [], pre != null ? [pre] : []))].sort((a, b) => a - b), sel = pre ?? Math.max(sm, cur);
  return `<select id="${id}">${vals.map(x => `<option value="${x}"${x === sel ? " selected" : ""}>R$ ${salCurto(x)}${x === pre ? " (pede)" : x === cur ? " (atual)" : x === sm ? " (merc.)" : ""}</option>`).join("")}</select>`;
}
export function selAnos(id, p, renova) {
  const ab = anoBase(G), ini = renova ? Math.max(p.ct ?? 0, ab - 1) : ab - 1, pad = renova ? 2 : anosContrato(G, p);
  const ops = (renova ? [0] : []).concat([1, 2, 3, 4, 5]).filter(n => ini + n <= ab + 4 && (n || renova));
  return `<select id="${id}">${ops.map(n => `<option value="${n}"${n === pad ? " selected" : ""}>${!n ? `Só o salário` : renova ? `Até ${ini + n} (+${n})` : `Até ${ini + n} (${temporadas(n)})`}</option>`).join("")}</select>`;
}
export const negDe = (id, t) => negDeDe(G, id, t);
// linha do seu elenco: contrato, salário e valor
export const colsMeu = p => {
  const ja = ultimoAno(G, p) && ["fim", "mercado"].includes(G.fase) && p.ct <= G.temp;
  if (p.ep) return [["fim da temp.", "empréstimo", ""], [salCurto(p.sal || 0), "salário/mês"], ["–", "emprestado"]];
  return [[`até ${p.ct ?? "–"}`, ja ? "termina já" : ultimoAno(G, p) ? "último ano" : "contrato", ultimoAno(G, p) ? "x-dn" : ""],
    [salCurto(p.sal || 0), insatisfeito(G, p) && !p.ep ? "insatisfeito" : "salário/mês", insatisfeito(G, p) && !p.ep ? "x-am" : ""], [p.ep ? "–" : virg1(valorDe(G, p)), p.ep ? "emprestado" : "valor (mi)"]];
};
// tempo de jogo no campeonato e o efeito na renovação
export function espacoTxt(p) {
  const x = participacao(G, p), n = (G.camp?.length || 0) + (G.kj?.[p.c] || 0); if (x == null) return "";
  const base = `Jogou ${conta(jogosTemp(p), "jogo", "jogos")} de ${n} na temporada${G.kj?.[p.c] ? " (campeonato e Copa)" : ""}${G.fase === "mercado" ? ", a passada" : ""}`;
  return quaseNaoJoga(G, p) ? `<p>${base}. <b class="x-am">Quase não joga:</b> pede bem mais para renovar e pode preferir sair.</p>` : semEspaco(G, p) ? `<p>${base}. <b class="x-am">Pouco espaço:</b> pede mais para renovar.</p>` : `<p>${base}.</p>`;
}
export function acoesMeu(p) {
  if (p.ep) return `<div class="macoes"><p>Emprestado ${esc(pelo(p.ep))} até o fim da temporada. Você paga o salário: ${salTxt(p.sal || 0)}. O contrato dele é com o clube de origem.</p><div class="tools"><button type="button" data-devol="${p.id}">Devolver ${esc(aoC(p.ep))}</button><button type="button" data-ficha="${p.id}">Ver ficha</button></div></div>`;
  const sm = salMercado(G, p), erro = erroElenco(G, p), x = negDe(p.id, "renova"), lst = (G.lst || []).includes(p.id);
  const ja = ["fim", "mercado"].includes(G.fase) && p.ct <= G.temp;
  let h = `<div class="macoes"><p>Ganha ${salTxt(p.sal || 0)}; o de mercado é ${salTxt(sm)}.${insatisfeito(G, p) ? ` <b class="x-am">Insatisfeito:</b> ganha menos de 70% do mercado, cai um pouco de fase e ouve propostas.` : ""}</p>`;
  h += `<p>Contrato até ${p.ct}${ja ? ": termina antes da temporada. Renove até o último dia da pré-temporada, ou ele sai de graça" : ultimoAno(G, p) ? ": último ano (renove até o fim da temporada, ou ele vira agente livre)" : ""}.</p>` + espacoTxt(p);
  if (ultimaTemp(G, p)) h += `<p><b>Última temporada da carreira:</b> ele anunciou que se aposenta no fim de ${p.apo}, aos ${idadeEm(p, p.apo)} anos.</p>`;
  if (x?.st === "env") h += `<p class="neg-st">Proposta enviada: ${salTxt(x.sal)}${x.an ? `, +${temporadas(x.an)}` : ""}. Ele responde ${quandoResposta(G)}.</p>`;
  else {
    const pre = mv.pre?.id === p.id ? mv.pre : null;
    h += `<div class="tat-sel nform"><span class="par"><label for="rS">Salário</label>${selSal("rS", p, pre?.sal)}</span><span class="par"><label for="rA">Contrato</label>${selAnos("rA", p, true)}</span></div>` +
      `<div class="tools"><button type="button" class="pri" data-envr="${p.id}">Enviar proposta</button></div><p class="muted">Ele responde ${quandoResposta(G)}: aceita, pede mais ou recusa. Destaques e titulares pedem um pouco mais.</p>`;
  }
  h += `<div class="tools"><button type="button" data-ficha="${p.id}">Ver ficha</button><button type="button" data-lst="${p.id}"${erro && !lst ? " disabled" : ""}>${lst ? "Tirar da lista de negociáveis" : "Listar como negociável"}</button>`;
  h += !erro ? (mv.conf === p.id ? `<button type="button" class="perigo" data-disp="${p.id}">Dispensar e pagar ${mi(multaDe(p))}</button><button type="button" data-cancel="1">Cancelar</button>` : `<button type="button" data-dispq="${p.id}">Dispensar (multa de ${mi(multaDe(p))})</button>`) : "";
  if (janelaAberta(G)) {
    const xc = negDe(p.id, "cede"), ec = erroEmprestimo(G, "cede", p, undefined);
    const nemp = (G.ofertas || []).filter(o => o.id === p.id && o.t === "emp").length;
    h += xc ? `<p class="neg-st">Oferecido por empréstimo: resposta ${quandoResposta(G)}.</p>` : nemp ? `<p class="neg-st">${nemp === 1 ? "Uma proposta" : `${nemp} propostas`} de empréstimo por ele em Negociações.</p>` : `<button type="button" data-cede="${p.id}"${ec ? " disabled" : ""}>Oferecer por empréstimo</button>`;
  }
  h += `</div>${lst ? `<p class="muted">Na lista de negociáveis: os clubes interessados fazem propostas${janelaAberta(G) ? "" : " quando a janela abrir"}, mais baixas que por quem não está à venda.</p>` : ""}`;
  if (erro) h += `<p class="muted">Não dá para vender, dispensar nem emprestar: ${esc(erro)}.</p>`;
  else if (janelaAberta(G) && !negDe(p.id, "cede")) { const ec = erroEmprestimo(G, "cede", p), mov = movidos(G).has(p.id); h += `<p class="muted">${ec ? esc(ec) : `Empréstimo: os clubes onde ele jogaria fazem propostas, e você escolhe. Ele fica lá até o fim da temporada, e o salário fica com esse clube. Jovens crescem mais quando jogam.${mov ? " Chegou nesta janela: pode sair por empréstimo agora, mas vendido só na próxima janela." : ""}`}</p>`; }
  else if (!janelaAberta(G) && !p.ep) h += `<p class="muted">Empréstimo e venda só com a janela aberta: na pré-temporada e entre as rodadas ${ECO.janela[0] + 1} e ${ECO.janela[1] + 1}.</p>`;
  return h + `</div>`;
}
// categoria de base: os jovens da temporada, para promover ao elenco ou liberar
export function baseHTML() {
  const B = G.base || [];
  if (!B.length) return `<section class="gr sec mprop mbase"><h3>Categoria de base</h3><p class="muted vaz">Os próximos jovens chegam na pré-temporada.</p></section>`;
  return `<section class="gr sec mprop mbase"><h3>Categoria de base <span class="qt">${B.length}</span></h3><p class="muted vaz">Promova para o elenco (contrato de 3 temporadas, salário de jovem) ou libere. Quem não subir até a próxima pré-temporada vai embora.</p>` +
    B.map((b, k) => { const r = b.rid != null ? G.P[b.rid] : null, v = r || {...b, ce: b.f, fx: b.f, mx: b.f}, i = idadeEm(v, anoBase(G));
      return `<div class="prop"><div class="prop-t">${psHTML(v)}${nmLinha(v, [`${i} anos`, r ? "renasceu no clube" : "", b.joia || r?.joia ? "joia da base" : "", (v.hab || []).join("/")].filter(Boolean).join(" · "))}${ovPotHTML(v)}</div><div class="tools"><button type="button" class="pri" data-prom="${k}">Promover</button><button type="button" data-libb="${k}">Liberar</button></div></div>`; }).join("") + `</section>`;
}
// seus jogadores emprestados a outros clubes
export function emprestadosHTML() {
  const fora = G.P.filter(p => p.ep === G.clube).sort((a, b) => b.ce - a.ce);
  if (!fora.length) return "";
  return `<section class="gr sec mprop memp"><h3>Emprestados <span class="qt">${fora.length}</span></h3>` + fora.map(p => `<div class="prop"><div class="prop-t">${psHTML(p)}${nmLinha(p, `${sw(p.c)}${esc(nomeC(p.c))} · ${conta(p.j || 0, "jogo", "jogos")} no campeonato`)}${ovPotHTML(p)}</div>${janelaAberta(G) ? `<div class="tools"><button type="button" data-volta="${p.id}">Trazer de volta</button></div>` : ""}</div>`).join("") +
    `<p class="muted vaz">Voltam no fim da temporada. Jovens com 15 jogos ou mais no campeonato crescem mais rápido.</p></section>`;
}
export function elencoMercHTML() {
  const el = elencoDe(G, G.clube), ult = el.filter(p => ultimoAno(G, p)).length, ins = el.filter(p => insatisfeito(G, p) && !negDe(p.id, "renova")).length, nl = (G.lst || []).length;
  let h = `<p class="mres">${[(G.base || []).length ? `${conta(G.base.length, "jovem", "jovens")} na base` : "", ult ? `${conta(ult, "jogador", "jogadores")} em último ano de contrato` : "", ins ? `${conta(ins, "insatisfeito", "insatisfeitos")} com o salário` : "", nl ? `${conta(nl, "negociável", "negociáveis")}` : ""].filter(Boolean).join(" · ") || "Nenhum contrato no último ano"}. Toque num jogador para propor renovação ou salário, listar como negociável, emprestar ou dispensar. A categoria de base fica no fim da lista.</p>`;
  if (ins) h += `<div class="tools"><button type="button" data-ajtodos="1">Propor o salário de mercado ${ins === 1 ? "ao insatisfeito" : `aos ${ins} insatisfeitos`}</button></div>`;
  // tela grande: os setores em colunas, como na Escalação: duas pilhas (goleiros e defensores; meio e ataque) ou quatro
  h += `<div class="pilhas"><div class="pilha">`;
  for (const [st, nome] of SETORES) {
    if (st === "M") h += `</div><div class="pilha">`;
    const ps = el.filter(p => p.s === st).sort((a, b) => b.ce - a.ce);
    if (ps.length) h += `<div class="gr g-${st}"><h3>${nome} <span class="qt">${ps.length}</span></h3>${ps.map(p => linhaMerc(p, "data-mp", colsMeu(p), mv.sel === p.id) + (mv.sel === p.id ? acoesMeu(p) : "")).join("")}</div>`;
  }
  return h + "</div></div>" + emprestadosHTML() + baseHTML();
}
// situação do jogador no clube dele (para quem quer comprar)
export function situacao(p, M) {
  if (p.c === LIVRE) return ["livre", "sem clube", "x-up"];
  const e = M.get(p.id); return e?.neg ? ["negociável", "no clube", "x-up"] : e?.chave ? ["destaque", "no clube", "x-dn"] : e?.tit ? ["titular", "no clube", ""] : ["reserva", "no clube", ""];
}
// pedir emprestado (só reservas de outros clubes, com a janela aberta): você paga o salário até o fim da temporada
export function pedeHTML(p, M) {
  if (p.c === LIVRE) return "";
  if (!janelaAberta(G)) return `<div class="macoes emp"><p class="muted">Empréstimo só com a janela aberta: na pré-temporada e entre as rodadas ${ECO.janela[0] + 1} e ${ECO.janela[1] + 1}.</p></div>`;
  const x = negDe(p.id, "pede"), e = erroEmprestimo(G, "pede", p, M);
  if (x) return `<div class="macoes emp"><p class="neg-st">Pedido de empréstimo enviado: resposta ${quandoResposta(G)}.</p></div>`;
  return `<div class="macoes emp"><p><b>Empréstimo</b> até o fim da temporada: você paga o salário (${salTxt(p.sal || 0)}), sem valor de transferência.</p><div class="tools"><button type="button" data-pede="${p.id}"${e ? " disabled" : ""}>Pedir emprestado</button></div>${e ? `<p class="muted">${esc(e)}</p>` : ""}</div>`;
}
export function acoesBusca(p, M) {
  const livre = p.c === LIVRE, x = negDe(p.id, "compra"), e = M.get(p.id), sit = livre ? "" : e?.neg ? `O ${nomeC(p.c)} listou como negociável: aceita menos que o valor.` : e?.chave ? `É um dos destaques do ${nomeC(p.c)}: só sai por bem mais que o valor.` : e?.tit ? `Titular no ${nomeC(p.c)}: o clube pede mais que o valor.` : `Reserva no ${nomeC(p.c)}: o clube pede um pouco mais que o valor.`;
  let h = `<div class="macoes"><div class="tools fic"><button type="button" data-ficha="${p.id}">Ver ficha e comparar</button></div><p>${livre ? "Sem clube: assina só pelo salário." : `Valor de mercado: ${reais(valorDe(G, p))}. ${esc(sit)}`}</p>`;
  h += `<p>${livre ? "" : `Ganha ${salTxt(p.sal || 0)}. `}Salário de mercado: ${salTxt(salMercado(G, p))}. Clube maior, da Série A ou mais forte atrai: ele aceita menos.</p>`;
  if (p.ep) return h + `<p class="neg-st">Está emprestado ${esc(pelo(p.ep))} até o fim da temporada: não dá para negociar agora.</p></div>`;
  if (x?.st === "env") return h + `<p class="neg-st">Proposta enviada. A resposta chega ${quandoResposta(G)}.</p></div>` + pedeHTML(p, M);
  if (x?.st === "acordo") return h + `<p class="neg-st">Acordo fechado: confirme ou cancele em Negociações, no alto da aba.</p></div>`;
  if (x?.fim) return h + `<p class="neg-st">${esc(nomeC(p.c))} encerrou a negociação por ele nesta janela.</p></div>` + pedeHTML(p, M);
  const pre = mv.pre?.id === p.id ? mv.pre : null, motivo = erroCompra(G, p, 0, M);
  h += `<div class="tat-sel nform${livre ? " um" : ""}">${livre ? "" : `<span class="par"><label for="pV">Valor</label>${selValor(p, pre?.v)}</span>`}<span class="par"><label for="pS">Salário</label>${selSal("pS", p, pre?.sal)}</span><span class="par"><label for="pA">Contrato</label>${selAnos("pA", p, false)}</span></div>`;
  return h + `<div class="tools"><button type="button" class="pri" data-env="${p.id}"${motivo ? " disabled" : ""}>Enviar proposta</button></div>${motivo ? `<p class="muted">${esc(motivo)}</p>` : `<p class="muted">A resposta chega ${quandoResposta(G)}: aceita, contraproposta ou recusa. Na terceira tentativa sem acordo, o clube encerra a negociação.</p>`}</div>` + pedeHTML(p, M);
}
export function buscaLista() {
  const nome = semAcento(mv.nome.trim()), cx = G.cx[G.clube] ?? 0, M = mapaElencos(G);
  let ps = G.P.filter(p => p.c !== G.clube && (p.c === LIVRE || CLUBES[p.c]) && (nome ? semAcento(p.n).includes(nome) : p.s === mv.set));
  if (mv.fil === "livres") ps = ps.filter(p => p.c === LIVRE);
  if (mv.fil === "neg") ps = ps.filter(p => M.get(p.id)?.neg);
  if (mv.fil === "caixa") ps = ps.filter(p => p.c === LIVRE || valorDe(G, p) <= cx);
  if (mv.pot) ps = ps.filter(p => potCarreira(p) >= mv.pot);
  const ida = p => idadeEm(p, anoBase(G)) ?? 99;
  ps.sort(mv.ord === "pot" ? (a, b) => potCarreira(b) - potCarreira(a) || b.ce - a.ce
    : mv.ord === "novos" ? (a, b) => ida(a) - ida(b) || potCarreira(b) - potCarreira(a)
    : mv.ord === "velhos" ? (a, b) => (ida(b) % 99) - (ida(a) % 99) || b.ce - a.ce
    : (a, b) => b.ce - a.ce);
  const n = ps.length, lim = Math.max(50, mv.lim || 50); ps = ps.slice(0, lim);
  if (!n) return `<p class="mres">Ninguém encontrado${nome ? " com esse nome" : ""}${mv.pot ? ` com potencial ${mv.pot} ou mais` : ""}.</p>`;
  return `<div class="gr g-${nome ? "x" : mv.set}">${ps.map(p => linhaMerc(p, "data-bp", [[virg1(valorDe(G, p)), "valor (mi)"], [salCurto(salMercado(G, p)), "salário/mês"], situacao(p, M)], mv.sel === p.id) + (mv.sel === p.id ? acoesBusca(p, M) : "")).join("")}</div>` +
    (n > lim ? `<button type="button" class="mmais" data-mmais="1">Mostrar mais ${Math.min(50, n - lim)} (de ${n - lim} restantes)</button>` : "") +
    `<p class="mres">${n > lim ? `Mostrando ${lim} de ${n}, ${{forca: "pelo overall", pot: "pelo potencial", novos: "dos mais novos para os mais velhos", velhos: "dos mais velhos para os mais novos"}[mv.ord]}.` : `${conta(n, "jogador", "jogadores")}.`} Valor de mercado em R$ milhões; salário de mercado por mês.</p>`;
}
export function buscaHTML() {
  return `<section class="pn sec mbusca"><div class="seg" role="group" aria-label="Posição">${[["G", "Goleiros"], ["D", "Defesa"], ["M", "Meio"], ["A", "Ataque"]].map(([s, n]) => `<button type="button" data-ms="${s}" aria-pressed="${mv.set === s && !mv.nome}">${n}</button>`).join("")}</div>` +
    `<div class="tat-sel"><span class="par"><label for="mFil">Mostrar</label><select id="mFil">${[["todos", "Todos"], ["neg", "Negociáveis"], ["caixa", "Valor no meu caixa"], ["livres", "Sem clube"]].map(([v, r]) => `<option value="${v}"${mv.fil === v ? " selected" : ""}>${r}</option>`).join("")}</select></span>` +
    `<span class="par"><label for="mNome">Nome</label><input id="mNome" type="search" value="${esc(mv.nome)}" placeholder="Ex.: Hulk" autocomplete="off" spellcheck="false"></span>` +
    `<span class="par"><label for="mPot">Potencial</label><select id="mPot">${[[0, "Qualquer"], [70, "70 ou mais"], [75, "75 ou mais"], [80, "80 ou mais"], [85, "85 ou mais"]].map(([v, r]) => `<option value="${v}"${mv.pot === v ? " selected" : ""}>${r}</option>`).join("")}</select></span>` +
    `<span class="par"><label for="mOrd">Ordenar por</label><select id="mOrd">${ORD_MERC.map(([v, r]) => `<option value="${v}"${mv.ord === v ? " selected" : ""}>${r}</option>`).join("")}</select></span></div></section><div id="mLista">${buscaLista()}</div>`;
}
// notícias do mercado: as suas negociações e as maiores da janela; a lista completa fica recolhida
export function transfHTML() {
  const t = anoBase(G), xs = (G.transf || []).filter(x => x[0] === t).slice().reverse();
  if (!xs.length) return "";
  const top = xs.filter(x => x[3] === G.clube || x[4] === G.clube).concat(xs.filter(x => x[3] !== G.clube && x[4] !== G.clube && x[4] !== LIVRE).sort((a, b) => b[5] - a[5])).slice(0, 6);
  return `<section class="gr sec mtrf"><h3>Notícias do mercado</h3><ul class="manch nmerc">${top.map(x => { const n = noticiaMov(G, x); return `<li class="${x[3] === G.clube || x[4] === G.clube ? "eu" : ""}"><span aria-hidden="true">${n.ic}</span>${esc(n.t)}</li>`; }).join("")}</ul>` +
    `<details class="mini"><summary>Todas as movimentações (${xs.length})</summary><ul class="trf">${xs.slice(0, 60).map(([, r, id, de, para, v, emp]) => { const p = G.P[id];
    return `<li class="${de === G.clube || para === G.clube ? "eu" : ""}"><span class="nm"><b>${esc(p.n)}</b><small>${de === LIVRE ? "sem clube" : esc(nomeC(de))} → ${para === LIVRE ? "dispensado" : esc(nomeC(para))} · ${r ? `depois da rodada ${r}` : "pré-temporada"}</small></span><span class="v">${v ? mi(v) : emp ? "empréstimo" : "livre"}</span></li>`; }).join("")}</ul></details></section>`;
}
// previsão do caixa no fim da temporada: salários, TV e patrocínio das rodadas que faltam, bilheteria dos jogos em casa
// (pela média até aqui) e a premiação pela posição atual
export function previsaoHTML() {
  const s = G.clube, d = divDe(G, s);
  if (G.fase !== "liga" && G.fase !== "playoff") return "";
  const n = G.fase === "liga" ? 38 - G.rod : 0, cal = calendario(G)[d], casa = cal.slice(G.rod).filter(r => r.some(([h]) => h === s)).length;
  const porRodada = (cotaTV(G, s) + (G.pv?.[s] ?? 0) - folhaMes(G, s) * 12 / 1000 - custoClube(G, s)) / 38, jc = G.camp.filter(c => c.casa && c.r).length;
  const renda = jc ? (G.bal?.bil || 0) / jc : bilheteriaEst(G, s) / 19;
  const pos = classificacao(G, d).findIndex(x => x.s === s), premio = (d === "A" ? ECO.premioA : ECO.premioB)[pos];
  const prev = r1((G.cx[s] ?? 0) + n * porRodada + casa * renda + premio);
  return `<p class="prev">Previsão para o fim da temporada: <b class="${prev < 0 ? "neg" : ""}">${mi(prev)}</b><small>Salários, custos do clube, TV e patrocínio das ${n} rodadas que faltam, ${casa} jogos em casa pela renda média e ${mi(premio)} de premiação pelo ${pos + 1}º lugar.</small></p>`;
}
