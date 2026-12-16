// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CLUBES} from "../data/base.ts";
import {rng} from "./nucleo.ts";
import {ECO, LIVRE, anoBase, contaSetor, elencoDe, r1, r5} from "./mercado.ts";
import {janelaAberta, liberar, mapaElencos, minimoVenda, movidos, pedidaJogador, pedidaRenovacao, transferir} from "./negociacao.ts";
import {quaseNaoJoga} from "./financas.ts";
import {aoC, avaliarEmprestimo, emprestar, erroEmprestimo, pelo} from "./emprestimos.ts";
import {artC} from "./pretemporada.ts";
import {nomeC} from "../texto.ts";
import type {Id, Jogador, Jogo, NegProposta, Negociacao, Resposta, TipoNeg} from "../tipos.ts";
import type {MapaElencos} from "./negociacao.ts";

// ---------- propostas do técnico ----------
export const erroElenco = (G: Jogo, p: Jogador): string => { const c = contaSetor(G, G.clube); return c[p.s] <= ECO.minSetor[p.s] ? `o elenco precisa de pelo menos ${ECO.minSetor[p.s]} ${({G: "goleiros", D: "defensores", M: "meio-campistas", A: "atacantes"})[p.s]}` : elencoDe(G, G.clube).length <= ECO.min ? `o elenco precisa de pelo menos ${ECO.min} jogadores` : ""; };
export const virg1 = (x: number): string => r1(x).toFixed(1).replace(".", ",");
// dinheiro para mostrar: R$ 12,3 mi; abaixo de 1 milhão, em mil (R$ 450 mil); negativo com o sinal na frente
export const reais = (x: number): string => (x < 0 ? "-" : "") + (Math.abs(x) >= 0.95 || x === 0 ? "R$ " + virg1(Math.abs(x)) + " mi" : "R$ " + Math.round(Math.abs(x) * 1000) + " mil");
export const salTxt = (x: number): string => x >= 1000 ? `${reais(x / 1000)} por mês` : `R$ ${x} mil por mês`;
// caixa negativo: não dá para comprar nem contratar (só vender, dispensar e renovar)
export const semCaixa = (G: Jogo): boolean => (G.cx[G.clube] ?? 0) < 0;
export const quandoResposta = (G: Jogo): string => G.fase === "mercado" ? "no próximo dia" : G.fase === "fim" ? "quando a pré-temporada abrir" : G.fase === "liga" ? "depois da próxima rodada" : "depois do próximo jogo";
// o que impede uma proposta de compra (ou contratação de quem está sem clube)
export function erroCompra(G: Jogo, p: Jogador, v = 0, M?: MapaElencos): string {
  if (p.c === G.clube) return "Ele já é do seu time.";
  if (semCaixa(G)) return "Com o caixa negativo não dá para contratar.";
  if (elencoDe(G, G.clube).length >= ECO.max) return `Seu elenco já tem ${ECO.max} jogadores.`;
  if (p.c === LIVRE) return "";
  if (!janelaAberta(G)) return `A janela está fechada: compras só na pré-temporada e entre as rodadas ${ECO.janela[0] + 1} e ${ECO.janela[1] + 1}. Quem está sem clube pode ser contratado a qualquer momento.`;
  if (p.ep) return `${p.n} está emprestado ${p.c === G.clube ? pelo(p.ep) : aoC(p.c)} até o fim da temporada.`;
  if (movidos(G).has(p.id)) return `${p.n} chegou ${aoC(p.c)} nesta janela: só pode ser vendido na próxima.`;
  if (!isFinite(minimoVenda(G, p, M))) return `${nomeC(p.c)} não vende: ficaria abaixo do mínimo no setor.`;
  if ((G.neg || []).some(x => x.id === p.id && x.fim)) return `${nomeC(p.c)} encerrou a negociação por ${p.n} nesta janela.`;
  if ((G.cx[G.clube] ?? 0) < v) return `Caixa insuficiente: você tem ${reais(G.cx[G.clube])}.`;
  return "";
}
// envia uma proposta: compra (valor, salário e duração), contratação de quem está sem clube (salário e duração) ou renovação
// (salário e quantas temporadas a mais; 0 muda só o salário). A resposta chega no próximo dia ou depois da próxima rodada
export function enviarProposta(G: Jogo, t: "cede" | "pede", id: Id): Resposta;
export function enviarProposta(G: Jogo, t: "compra" | "renova", id: Id, v: number, sal: number, an: number): Resposta;
export function enviarProposta(G: Jogo, t: TipoNeg, id: Id, v?: number, sal?: number, an?: number): Resposta {
  const p = G.P[id]; G.neg ||= [];
  // empréstimo: oferecer um jogador seu (cede) ou pedir um de outro clube (pede)
  if (t === "cede" || t === "pede") {
    const e = erroEmprestimo(G, t, p); if (e) return {erro: e};
    if (G.neg.some(x => x.id === id && x.st === "env")) return {erro: `Já há uma proposta por ${p.n} esperando resposta.`};
    G.neg.push({k: G.negN = (G.negN || 0) + 1, t, id, c: p.c, v: 0, sal: p.sal || 0, an: 0, st: "env", n: 1});
    return {ok: true, msg: t === "cede" ? `${p.n} foi oferecido por empréstimo: resposta ${quandoResposta(G)}.` : `Pedido de empréstimo de ${p.n} enviado ${aoC(p.c)}: resposta ${quandoResposta(G)}.`};
  }
  if (t === "compra" && G.neg.filter(x => x.st === "env" && x.t === "compra").length >= 6) return {erro: "Você já tem 6 propostas de compra esperando resposta."};
  const ant = G.neg.find(x => x.id === id && x.t === t && !x.fim);
  if (t === "compra") { const e = erroCompra(G, p, v); if (e) return {erro: e}; }
  else {
    if (p.c !== G.clube) return {erro: "Ele não é do seu time."};
    if (p.ep) return {erro: `${p.n} está emprestado ${pelo(p.ep)}: o contrato é com o clube dele.`};
    const ct = Math.max(p.ct ?? 0, anoBase(G) - 1) + an!;  // compra e renovação vêm com v, sal e an
    if (ct > anoBase(G) + 4) return {erro: `O contrato pode ir no máximo até ${anoBase(G) + 4}.`};
    if (p.apo != null && ct > p.apo) return {erro: `${p.n} se aposenta no fim de ${p.apo}: o contrato pode ir no máximo até ${p.apo}.`};
    if (!an && sal! <= (p.sal || 0)) return {erro: "Para mudar só o salário, ofereça mais do que ele ganha hoje."};
  }
  const x = {k: G.negN = (G.negN || 0) + 1, t, id, c: t === "compra" ? p.c : G.clube, v: t === "compra" && p.c !== LIVRE ? v : 0, sal, an, st: "env",
    r1: ant?.r1 ?? Math.round((0.94 + 0.16 * rng()) * 100) / 100, r2: ant?.r2 ?? Math.round((0.95 + 0.12 * rng()) * 100) / 100, r3: ant?.r3 ?? Math.round(rng() * 100) / 100, n: (ant?.n || 0) + 1} as NegProposta;
  G.neg = G.neg.filter(y => y !== ant); G.neg.push(x);
  if (t === "renova" && G.fase !== "liga" && G.fase !== "mercado") { G.tick = (G.tick || 0) + 1; x.msg = avaliarProposta(G, x, mapaElencos(G)); x.tk = G.tick; return {ok: true, msg: x.msg}; }
  return {ok: true, msg: `Proposta enviada${t === "renova" ? ` a ${p.n}` : p.c === LIVRE ? ` a ${p.n}` : ` ao ${nomeC(p.c)} por ${p.n}`}: resposta ${quandoResposta(G)}.`};
}
// fecha o negócio combinado (ao aceitar uma contraproposta, ou quando os dois lados aceitam)
export function fecharNegocio(G: Jogo, x: Negociacao): string {
  const p = G.P[x.id];
  if (x.t === "renova") {
    if (p.c !== G.clube) return `${p.n} não é mais do seu time.`;
    p.ct = Math.max(p.ct ?? 0, anoBase(G) - 1) + x.an; p.sal = x.sal; x.st = "ok";
    return `${p.n} ${x.an ? `renovou até ${p.ct}` : "aceitou o novo salário"}: ${salTxt(p.sal)}.`;
  }
  if (p.c !== x.c) { x.st = "rec"; return `${p.n} já foi negociado com outro clube.`; }
  const e = erroCompra(G, p, x.v); if (e) { x.st = "rec"; return e; }
  const de = p.c; x.st = "ok"; transferir(G, p, G.clube, x.v, x.sal, x.an);
  return de === LIVRE ? `${p.n} assinou até ${p.ct}, com salário de ${salTxt(p.sal)}.` : `${p.n} é do ${nomeC(G.clube)}: ${reais(x.v)} ao ${nomeC(de)}, contrato até ${p.ct} e salário de ${salTxt(p.sal)}.`;
}
// resposta do clube (valor) e do jogador (salário): aceita, contraproposta (o que pedem) ou recusa. Na terceira tentativa sem
// acordo, o clube encerra a negociação na janela
export function avaliarProposta(G: Jogo, x: Negociacao, M: MapaElencos): string {
  if (x.t === "cede" || x.t === "pede") return avaliarEmprestimo(G, x, M);
  const p = G.P[x.id];
  if (x.t === "compra" && p.c !== x.c) { x.st = "rec"; return x.c === LIVRE && CLUBES[p.c] ? `${p.n} assinou com ${artC(p.c)} antes de responder à sua proposta.` : `${p.n} já foi negociado com outro clube.`; }
  let clube = "ok", jog = "ok", cv = x.v, cs = x.sal;
  if (x.t === "compra" && p.c !== LIVRE) {
    const min = minimoVenda(G, p, M) * x.r1;
    if (!isFinite(min)) { x.st = "rec"; return `${nomeC(p.c)} não vende ${p.n} agora.`; }
    if (x.v < min) { if (x.v >= 0.75 * min) { clube = "contra"; cv = Math.ceil(min * 2) / 2; } else clube = "rec"; }
  }
  const dem = r5((x.t === "renova" ? pedidaRenovacao(G, p, M) : pedidaJogador(G, p, G.clube)) * x.r2);
  // quem quase não joga pode preferir sair (metade das vezes): só renova por um salário bem maior
  if (x.t === "renova" && x.an > 0 && quaseNaoJoga(G, p) && (x.r3 ?? 1) < 0.5 && x.sal < 1.3 * dem) { x.st = "rec"; return `${p.n} quase não jogou e prefere procurar outro clube: só renovaria por pelo menos ${salTxt(r5(1.3 * dem))}.`; }
  if (x.sal < dem) { if (x.sal >= 0.8 * dem) { jog = "contra"; cs = dem; } else jog = "rec"; }
  const nome = x.t === "compra" && p.c !== LIVRE ? nomeC(p.c) : p.n;
  if (clube === "rec" || jog === "rec") {
    x.st = "rec"; if (x.n >= 3 && x.t === "compra") x.fim = 1;
    const fim = x.fim ? " e encerrou a negociação nesta janela" : "";
    return clube === "rec" ? `${nome} recusou a proposta por ${p.n}: muito abaixo do que pede${fim}.` : `${p.n} recusou o salário oferecido${x.t === "compra" && p.c !== LIVRE ? ` (o ${nomeC(p.c)} aceitava o valor)` : ""}${fim}.`;
  }
  if (clube === "contra" || jog === "contra") {
    if (x.n >= 3 && x.t === "compra" && p.c !== LIVRE && clube === "contra") { x.st = "rec"; x.fim = 1; return `${nome} não aceitou a terceira proposta por ${p.n} e encerrou a negociação nesta janela.`; }
    x.st = "contra"; x.cv = cv; x.cs = cs; x.ate = 2;
    return [clube === "contra" ? `${nomeC(p.c)} pede ${reais(cv)} por ${p.n}` : "", jog === "contra" ? `${p.n} pede ${salTxt(cs)}` : ""].filter(Boolean).join("; ") + ".";
  }
  if (x.t === "compra") {
    x.st = "acordo"; x.ate = 2;
    return p.c === LIVRE ? `${p.n} aceitou a proposta.` : `${nomeC(p.c)} aceitou o valor, e ${p.n} topou o salário.`;
  }
  return fecharNegocio(G, x);
}
// confirmar o acordo (a compra só acontece aqui) ou desistir dele
export function confirmarNegocio(G: Jogo, k: number): Resposta {
  const x = (G.neg || []).find(y => y.k === k && y.st === "acordo"); if (!x) return {erro: "Esse acordo não está mais aberto."};
  const msg = fecharNegocio(G, x); x.msg = msg; x.tk = G.tick;
  return x.st === "ok" ? {ok: true, msg} : {erro: msg};
}
// aceitar a contraproposta: os dois lados já toparam esses valores, então o negócio fecha na hora
export function aceitarContra(G: Jogo, k: number): Resposta {
  const x = (G.neg || []).find(y => y.k === k && y.st === "contra"); if (!x) return {erro: "Essa negociação não está mais aberta."};
  x.v = x.cv!; x.sal = x.cs!; const msg = fecharNegocio(G, x); x.msg = msg; x.tk = G.tick;
  return x.st === "ok" ? {ok: true, msg} : {erro: msg};
}
// listar (ou tirar da lista) como negociável: os outros clubes ficam sabendo e fazem mais propostas, mais baixas
export function alternarLista(G: Jogo, id: Id): Resposta {
  const p = G.P[id]; G.lst ||= [];
  if (p.ep && !G.lst.includes(id)) return {erro: `${p.n} está emprestado ${pelo(p.ep)}: não dá para negociar.`};
  if (G.lst.includes(id)) { G.lst = G.lst.filter(x => x !== id); return {ok: true, msg: `${p.n} saiu da lista de negociáveis.`}; }
  G.lst.push(id); return {ok: true, msg: `${p.n} está na lista de negociáveis: os outros clubes ficam sabendo e as propostas chegam${janelaAberta(G) ? "" : " quando a janela abrir"}.`};
}
// propostas recebidas: aceitar (negócio na hora), recusar ou pedir mais (o clube responde no próximo dia ou rodada)
// k: índice em G.ofertas; pedido: quanto pedir (só na ação "pedir")
export function responderOferta(G: Jogo, k: number, acao: "aceitar" | "recusar" | "pedir", pedido?: number): Resposta {
  const o = G.ofertas[k]; if (!o) return {erro: "Proposta não encontrada."};
  const p = G.P[o.id];
  if (acao === "aceitar" && o.t === "emp") {
    if (!janelaAberta(G)) return {erro: "A janela fechou."};
    if (p.c !== G.clube || p.ep) return {erro: `${p.n} não está mais disponível para empréstimo.`};
    const e = erroElenco(G, p); if (e) return {erro: `Não dá para emprestar: ${e}.`};
    if (elencoDe(G, o.clube).length >= ECO.max) { G.ofertas.splice(k, 1); return {erro: `${nomeC(o.clube)} completou o elenco e não tem mais vaga para ${p.n}.`}; }
    emprestar(G, p, o.clube);
    if (o.taxa) { G.cx[o.clube] = r1((G.cx[o.clube] ?? 0) - o.taxa); G.cx[G.clube] = r1((G.cx[G.clube] ?? 0) + o.taxa); G.bal.vend = r1((G.bal.vend || 0) + o.taxa); }
    return {ok: true, msg: `${p.n} foi emprestado ${aoC(o.clube)} até o fim da temporada, onde deve ${o.tit ? "ser titular" : "entrar no time de vez em quando"}. O salário fica com eles${o.taxa ? `, e você recebe ${reais(o.taxa)} de taxa` : ""}.`};
  }
  if (acao === "aceitar") { if (!janelaAberta(G)) return {erro: "A janela fechou."}; const e = erroElenco(G, p); if (e) return {erro: `Não dá para vender: ${e}.`}; const v = o.v; transferir(G, p, o.clube, v); return {ok: true, msg: `${p.n} foi vendido ao ${nomeC(o.clube)} por ${reais(v)}.`}; }
  if (acao === "recusar") { G.ofertas.splice(k, 1); return {ok: true, msg: o.st === "aceita" ? `Venda de ${p.n} cancelada.` : "Proposta recusada."}; }
  if (!(pedido! > o.v)) return {erro: "Peça mais do que a oferta."};
  o.st = "pedi"; o.pv = r1(pedido!); o.ate = 2;
  return {ok: true, msg: `Você pediu ${reais(o.pv)} ao ${nomeC(o.clube)} por ${p.n}: resposta ${quandoResposta(G)}.`};
}
// o dia (ou a rodada) seguinte: respostas às suas propostas e aos seus pedidos; propostas antigas vencem
export function processarNegociacoes(G: Jogo): void {
  G.neg ||= []; const M = mapaElencos(G), msgs: string[] = [];  // as respostas ficam na aba Mercado (não aparecem depois do jogo)
  // o que já foi mostrado sai; contraproposta sem resposta vence em dois dias (ou rodadas)
  G.neg = G.neg.filter(x => x.st === "env" || ((x.st === "contra" || x.st === "acordo") && --x.ate! > 0) || (x.fim && janelaAberta(G)));
  G.tick = (G.tick || 0) + 1;
  for (const x of G.neg) if (x.st === "env") { x.msg = avaliarProposta(G, x, M); x.tk = G.tick; }
  for (const o of G.ofertas) {
    const p = G.P[o.id];
    if (o.st === "pedi") {
      // aceitou o pedido: a venda só acontece quando você confirma
      // pedido feito: pv existe; max, na proposta de compra (pedir mais não vale para empréstimo)
      if (o.pv! <= o.max!) { o.st = "aceita"; o.v = o.pv!; o.ate = 2; }
      else if (o.pv! <= o.max! * 1.2) { o.st = "ultima"; o.v = o.max!; o.ate = 2; msgs.push(`${nomeC(o.clube)} não chega a ${reais(o.pv!)}, mas sobe para ${reais(o.v)} por ${p.n}: é a última oferta.`); }
      else { o.st = "fim"; msgs.push(`${nomeC(o.clube)} achou alto o pedido por ${p.n} e desistiu.`); }
    } else if (--o.ate <= 0) o.st = "fim";
  }
  G.ofertas = G.ofertas.filter(o => o.st !== "fim" && G.P[o.id].c === G.clube);
  G.resp = {tk: G.tick, xs: msgs};
}
// dispensar: o jogador sai na hora e o clube paga a multa (3 meses de salário)
export const multaDe = (p: Jogador): number => r1((p.sal || 0) * ECO.multa / 1000);
export function dispensar(G: Jogo, id: Id): Resposta {
  const p = G.P[id], e = erroElenco(G, p); if (p.c !== G.clube) return {erro: "Ele não é do seu time."}; if (p.ep) return {erro: `${p.n} está emprestado: devolva-o ${aoC(p.ep)}.`}; if (e) return {erro: `Não dá para dispensar: ${e}.`};
  const m = multaDe(p); G.cx[G.clube] = r1(G.cx[G.clube] - m); G.bal.sal = r1(G.bal.sal + m); liberar(G, p);
  return {ok: true, msg: `${p.n} foi dispensado (multa de ${reais(m)}).`};
}
