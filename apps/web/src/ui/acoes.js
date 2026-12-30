// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {BASE, G, S, setBASE, setG} from "../estado.js";
import {CLUBES, POS_STD, habDe} from "@jogo/motor/data/base";
import {elencoDe, insatisfeito, salMercado} from "@jogo/motor/engine/mercado";
import {aceitarContra, alternarLista, confirmarNegocio, dispensar, enviarProposta, quandoResposta, responderOferta} from "@jogo/motor/engine/propostas";
import {investir} from "@jogo/motor/engine/financas";
import {liberarBase, promoverBase} from "@jogo/motor/engine/categoria-base";
import {assinarPat} from "@jogo/motor/engine/patrocinio";
import {alternarAutoEscalacao, alternarEscalado, assistirCopa, assumirClube, devolverEmprestado, escalarAutomatico, escolherCapitao, escolherCobrador, escolherReplay, escolherCampinho, mudarEstrategia, mudarEstrategiaAoVivo, mudarFormacao, novaCarreira, ordemPenaltis, podeAssistirCopa, podePularPreTemporada, proximoPasso, pularPreTemporada, removerNegociacao, trazerDeVolta} from "@jogo/motor/comandos";
import {$} from "./base.js";
import {nomeC} from "@jogo/motor/texto";
import {abaPadrao, render, topo} from "./render.js";
import {abrirTrocas, fecharTrocas, ficarSemTroca, goleiroDoBanco, improvisarNoGol, mudarVelocidade, pausar, pularDisputa, pularParaOFim, seguirSemGoleiro, selecionar, substituir} from "@jogo/motor/aovivo";
import {rodarNarrando} from "@jogo/motor/narrador";
import {ajustaFundo, apitoFinal, atualizarVivo, continuar, fimNaTela, iniciarRelogio, tick, vv} from "./vivo.js";
import {pulaLance} from "./campinho3d.js";
import {mv} from "./mercado.js";
import {buscaLista, negDe} from "./negociacoes.js";
import {desenharFicha, fv} from "./ficha.js";
import {abrirRever} from "./rever.js";
import {cala, ligaSom, somLigado} from "./som.js";
import {abreJa, conta, pularCaso, pularReplay, pularTroca} from "./painel.js";
import {gcMostrar} from "./campanha.js";
import {BASE0, salvar} from "../save/persistencia.js";
import {abrirDaLista, apagarDaLista, carregarCodigo, codigoDoJogo, guardarNaLista, lerArquivo, listaHTML, salvarJogo, toast} from "../save/jogos-salvos.js";

// ---------- ações ----------
document.addEventListener("toggle", e => { if (e.target.id === "invBox") mv.invA = e.target.open; }, true);
$("tabs").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; S.aba = b.dataset.t; S.ultAba = null; mv.sel = null; mv.conf = null; scrollTo(0, 0); render(); if (G?.partida) ajustaFundo(); });
$("jogar").addEventListener("click", () => {
  // pular para o fim: o resto da partida é simulado na hora (lesões trocadas automaticamente)
  if (G.partida) { G.aviso = ""; rodarNarrando(G, 90); apitoFinal(); return; }
  // fora de partida (motor/comandos): no fim da rodada, volta à preparação (Escalação, Tabela, Carreira) e esconde a aba
  // Jogo; senão começa os jogos ao vivo (todos os da rodada andam juntos, minuto a minuto) ou avança o calendário (um dia
  // de pré-temporada ou a virada de temporada)
  const passo = proximoPasso(G);
  if (passo === "jogo") { S.aba = "jogo"; iniciarRelogio(); render(); salvar(); scrollTo(0, 0); return; }
  if (passo !== "preparacao") { mv.sel = null; mv.conf = null; mv.vendas = null; }
  S.aba = abaPadrao(); render(); salvar(); scrollTo(0, 0);
});
// segundo botão da barra de baixo: assistir à fase da Copa sem o seu time, ou pular a pré-temporada
$("pickTudo").addEventListener("click", () => {
  if (G && podeAssistirCopa(G)) {
    // assistir à fase da Copa: os jogos ao vivo (0,15 s por minuto), depois os resultados e as manchetes
    assistirCopa(G); S.aba = "jogo"; iniciarRelogio(); render(); salvar(); scrollTo(0, 0); return;
  }
  // pré-temporada: passa os dias que faltam e começa a temporada
  if (!G || !podePularPreTemporada(G)) return;
  mv.sel = null; mv.conf = null; mv.vendas = null;
  pularPreTemporada(G); S.aba = "esc";
  render(); salvar(); scrollTo(0, 0);
});
// a tela com uma barra fixa no pé (um filho direto do painel) tem a classe combarra (07-jogo.css)
{ const p = $("painel"), confere = () => p.classList.toggle("combarra", [...p.children].some(e => e.classList.contains("barra"))); new MutationObserver(confere).observe(p, {childList: true}); confere(); }
// dedo na barra de controles do jogo: segura o relógio até soltar (no máximo 1,5 s)
$("painel").addEventListener("pointerdown", e => { if (e.target.closest("#vivoTools")) { vv.toque = true; clearTimeout(vv.tq); vv.tq = setTimeout(() => vv.toque = false, 1500); } });
for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, () => { if (vv.toque) setTimeout(() => vv.toque = false, 60); });
$("painel").addEventListener("click", e => {
  if (G && G.partida && e.target.closest("#vivoCampo")) { pularTroca() || pularCaso() || pulaLance() || abreJa(); return; }  // um toque pula a substituição (ou o cartão, ou a lesão) que está na tela, ou leva o lance à etapa seguinte
  const t = e.target.closest("button"); if (!t) return;
  if (G && G.partida) {
    // jogo ao vivo: as regras estão no motor (@jogo/motor/aovivo); aqui, o relógio e o redesenho
    if (t.id === "vivoRep") { pularReplay(); return; }
    if (t.id === "vivoPausa") { pausar(vv, "manual"); atualizarVivo(); topo(G.clube); return; }
    if (t.id === "vivoSom") { ligaSom(!somLigado()); atualizarVivo(); return; }  // o som (vale para o aparelho, não para a carreira)
    if (t.id === "vivoDisp") { cala(); if (pularDisputa(G, vv)) fimNaTela(); return; }  // pular a disputa: vai direto ao resultado
    // velocidade: 1x, 2x e 4x (vale para os próximos jogos também)
    if (t.id === "vivoVel") { const ms = mudarVelocidade(G); if (vv.timer) { clearInterval(vv.timer); vv.timer = setInterval(tick, ms); } atualizarVivo(); salvar(); return; }
    // pular para o fim: o resto da partida é simulado na hora (trocas obrigatórias feitas automaticamente)
    if (t.id === "vivoPular") { cala(); pularParaOFim(G, vv); fimNaTela(); return; }
    if (t.id === "vivoSeguir") { continuar(); return; }
    if (t.id === "vivoTrocas") { abrirTrocas(vv); atualizarVivo(); topo(G.clube); $("vivoTroca").scrollIntoView({block: "start"}); return; }
    if (t.id === "vivoFechar") { fecharTrocas(vv); atualizarVivo(); return; }
    if (t.dataset.sai) { selecionar(vv, +t.dataset.sai); atualizarVivo(); return; }
    if (t.dataset.entra && vv.sel != null) { if (substituir(G, vv, +t.dataset.entra)) salvar(); atualizarVivo(); topo(G.clube); return; }
    if (t.id === "vivoSem") { if (ficarSemTroca(G, vv)) salvar(); atualizarVivo(); return; }  // lesão sem troca: um a menos
    // goleiro expulso: quem sai para o goleiro entrar, o goleiro que entra, ou quem vai para o gol
    if (t.dataset.saig) { selecionar(vv, +t.dataset.saig); atualizarVivo(); return; }
    if (t.dataset.entrag || t.dataset.gol || t.id === "vivoSemGol") {
      const feito = t.id === "vivoSemGol" ? seguirSemGoleiro(G, vv) : t.dataset.gol ? improvisarNoGol(G, vv, +t.dataset.gol) : goleiroDoBanco(G, vv, +t.dataset.entrag);
      if (feito) salvar();
      atualizarVivo(); topo(G.clube); return;
    }
    return;
  }
  // rever os lances do jogo que acabou (o botão embaixo do placar ou um gol da lista)
  if (G && t.dataset.rv) { abrirRever(+t.dataset.rv); return; }
  // assumir outro clube (demitido ou convidado)
  if (G && t.dataset.assume) {
    if (assumirClube(G, t.dataset.assume)) { mv.sel = null; S.aba = abaPadrao(); render(); salvar(); scrollTo(0, 0); }
    return;
  }
  // aba Mercado: abrir um jogador, propor compra, renovação ou salário, listar como negociável, dispensar e responder propostas
  if (G && S.aba === "merc") {
    const d = t.dataset, fim = r => {
      const m = r?.erro || r?.msg || ""; if (m) mv.msg = m; G.aviso = ""; render(); salvar();
      const a = m && document.querySelector("#painel > .aviso"); if (a) { const q = a.getBoundingClientRect(); if (q.bottom < 60 || q.top > innerHeight - 100) toast(m, 7000); }
    };
    if (d.ma) { mv.aba = d.ma; mv.sel = null; mv.conf = null; render(); return; }
    if (d.ms) { mv.set = d.ms; mv.nome = ""; mv.sel = null; mv.lim = 50; render(); return; }
    if (d.mmais) { mv.lim = (mv.lim || 50) + 50; $("mLista").innerHTML = buscaLista(); return; }
    // investir: o primeiro toque abre a confirmação (toques logo depois são ignorados, para um toque duplo não gastar)
    if (d.inv) { mv.invC = d.inv; mv.invT = performance.now(); render(); return; }
    if (d.invno) { mv.invC = null; render(); return; }
    if (d.invok) { if (mv.invC !== d.invok || performance.now() - (mv.invT || 0) < 450) return; mv.invC = null; fim(investir(G, d.invok)); return; }
    if (d.renov) { mv.aba = "elenco"; mv.sel = +d.renov; mv.conf = null; mv.pre = null; mv.rolar = true; render(); return; }
    if (d.mp || d.bp) { const id = +(d.mp || d.bp); mv.sel = mv.sel === id ? null : id; mv.conf = null; if (mv.pre?.id !== id) mv.pre = null; render(); return; }
    if (d.pat) { fim(assinarPat(G, +d.pat)); return; }
    // propostas: compra (ou contratação de quem está sem clube), renovação ou salário; listar como negociável
    const val = id => +($(id)?.value || 0);
    if (d.env) { const r = enviarProposta(G, "compra", +d.env, val("pV"), val("pS"), val("pA")); if (r.ok) mv.pre = null; fim(r); return; }
    if (d.envr) { const r = enviarProposta(G, "renova", +d.envr, 0, val("rS"), val("rA")); if (r.ok) mv.pre = null; fim(r); return; }
    if (d.ajtodos) { const ps = elencoDe(G, G.clube).filter(p => insatisfeito(G, p) && !negDe(p.id, "renova")); for (const p of ps) enviarProposta(G, "renova", p.id, 0, salMercado(G, p), 0); fim({msg: `${conta(ps.length, "proposta enviada", "propostas enviadas")}: resposta ${quandoResposta(G)}.`}); return; }
    if (d.lst) { fim(alternarLista(G, +d.lst)); return; }
    if (d.acc) { fim(aceitarContra(G, +d.acc)); return; }
    if (d.conf) { fim(confirmarNegocio(G, +d.conf)); return; }
    if (d.rm) { removerNegociacao(G, +d.rm); render(); salvar(); return; }
    if (d.nova) { const x = G.neg.find(y => y.k === +d.nova); if (x) { const p = G.P[x.id]; mv.pre = {id: x.id, v: x.cv, sal: x.cs}; mv.sel = x.id; mv.conf = null; mv.rolar = true; if (x.t === "renova") mv.aba = "elenco"; else { mv.aba = "buscar"; mv.nome = p.n; mv.fil = "todos"; } } render(); return; }
    if (d.pedir) { const k = +d.pedir; fim(responderOferta(G, k, "pedir", +($("pm-" + k)?.value || 0))); return; }
    if (d.dispq) { mv.conf = +d.dispq; render(); return; }
    if (d.cancel) { mv.conf = null; render(); return; }
    if (d.disp) { const r = dispensar(G, +d.disp); if (r.ok) mv.sel = null; mv.conf = null; fim(r); return; }
    if (d.of) { const [k, a] = d.of.split(":"); fim(responderOferta(G, +k, a)); return; }
    if (d.ficha) { fv.id = +d.ficha; fv.cmp = null; desenharFicha(); return; }
    if (d.prom) { fim(promoverBase(G, +d.prom)); return; }
    if (d.libb) { fim(liberarBase(G, +d.libb)); return; }
    if (d.cede) { fim(enviarProposta(G, "cede", +d.cede)); return; }
    if (d.pede) { fim(enviarProposta(G, "pede", +d.pede)); return; }
    if (d.devol) { const r = devolverEmprestado(G, +d.devol); if (r) { mv.sel = null; fim(r); } return; }
    if (d.volta) { const r = trazerDeVolta(G, +d.volta); if (r) fim(r); return; }
  }
  if (t.dataset.id) {
    // as vagas que sobram têm de dar para o mínimo (1 goleiro, 3 defensores e 2 meio-campistas)
    const aviso = alternarEscalado(G, +t.dataset.id); if (aviso) S.avisoEsc = aviso;
    render(); salvar(); return;
  }
  if (t.dataset.d) { S.divTab = t.dataset.d; render(); return; }
  if (t.dataset.c) {
    S.escolha = t.dataset.c;
    for (const c of $("painel").querySelectorAll(".cb")) c.setAttribute("aria-pressed", c.dataset.c === S.escolha);
    const bt = $("comecar"); if (bt) { bt.disabled = false; bt.textContent = "Começar com " + nomeC(S.escolha); }
    return;
  }
  if (t.id === "auto") { escalarAutomatico(G); render(); salvar(); }
  if (t.id === "autoTog") { alternarAutoEscalacao(G); render(); salvar(); }
  if (t.id === "comecar" && S.escolha) { S.regrasDe = S.escolha; render(); scrollTo(0, 0); return; }
  if (t.id === "regrasVolta") { S.regrasDe = null; render(); scrollTo(0, 0); return; }
  if (t.id === "regrasOk" && S.regrasDe) {
    if (G) guardarNaLista(G);  // a carreira que estava aberta fica na lista de jogos salvos
    setG(novaCarreira(BASE, S.regrasDe, BASE !== BASE0)); S.trocando = false; S.regrasDe = null; S.aba = abaPadrao();  // a escalação, ou o mercado na pré-temporada
    render(); salvar(); scrollTo(0, 0);
  }
  if (t.id === "expGerar") {
    codigoDoJogo().then(c => { $("expTxt").value = c; $("expCopiar").disabled = false; $("jogoMsg").textContent = `Código gerado: ${c.length.toLocaleString("pt-BR")} caracteres.`; })
      .catch(() => { $("jogoMsg").textContent = "Não consegui gerar o código."; });
    return;
  }
  if (t.id === "salvarJogo") { salvarJogo(); return; }
  if (t.id === "abrirLista") { S.listaVis = !S.listaVis; S.apagarCid = null; render(); if (S.listaVis) $("listaJogos")?.scrollIntoView({block: "nearest"}); return; }
  // (logo depois de abrir a confirmação, toques na lista são ignorados: um toque duplo não cai em outro botão)
  if ((t.dataset.slot || t.dataset.slotdel || t.dataset.slotok) && performance.now() - S.confDesde < 450) return;
  if (t.dataset.slot) { abrirDaLista(t.dataset.slot); return; }
  // apagar: o primeiro toque só abre a confirmação; apaga com "Apagar" dentro dela, "Cancelar" fecha
  if (t.dataset.slotdel) {
    S.apagarCid = t.dataset.slotdel; $("listaJogos").outerHTML = listaHTML(); S.confDesde = performance.now();
    const c = document.querySelector(".sl-conf"), r = c?.getBoundingClientRect(), barra = $("acoes")?.hidden ? 0 : $("acoes")?.offsetHeight || 0;
    if (r && r.bottom > innerHeight - barra - 8) scrollBy({top: r.bottom - (innerHeight - barra - 16), behavior: "smooth"});
    return;
  }
  if (t.dataset.slotno) { S.apagarCid = null; $("listaJogos").outerHTML = listaHTML(); return; }
  if (t.dataset.slotok) {
    const cid = t.dataset.slotok; if (S.apagarCid !== cid) return;
    S.apagarCid = null; t.disabled = true;
    apagarDaLista(cid).finally(() => { const l = $("listaJogos"); if (l) l.outerHTML = listaHTML(); });
    return;
  }
  if (t.id === "expCopiar") {
    // só diz "copiado" quando a cópia deu certo (no app do Claude no iPhone a área de transferência pode ser recusada)
    const area = $("expTxt"), c = area.value, ok = () => { $("jogoMsg").textContent = "Código copiado."; };
    const falhou = () => { $("jogoMsg").textContent = "Não consegui copiar o código aqui. Prefira o arquivo do jogo."; };
    (navigator.clipboard?.writeText(c) || Promise.reject()).then(ok).catch(() => {
      let feito = false;
      try { area.removeAttribute("readonly"); area.focus(); area.setSelectionRange(0, c.length); feito = document.execCommand("copy"); } catch (_) {}
      area.setAttribute("readonly", ""); feito ? ok() : falhou();
    });
    return;
  }
  if (t.id === "impCarregar") { carregarCodigo($("impJogo").value); return; }
  if (t.id === "trocar") { S.trocando = true; S.escolha = null; render(); scrollTo(0, 0); }
  if (t.id === "voltar") { S.trocando = false; render(); }
  if (t.id === "importar") {
    const r = importarCSV($("imp").value);
    if (typeof r === "string") { $("impMsg").textContent = r; return; }
    setBASE(r); S.trocando = true; S.escolha = null; render(); scrollTo(0, 0);
  }
});
// busca do mercado por nome: só a lista é redesenhada (o campo não perde o foco)
$("painel").addEventListener("input", e => { if (e.target.id === "mNome") { mv.nome = e.target.value; mv.sel = null; mv.lim = 50; $("mLista").innerHTML = buscaLista(); for (const b of $("painel").querySelectorAll("[data-ms]")) b.setAttribute("aria-pressed", b.dataset.ms === mv.set && !mv.nome); } });
for (const ev of ["pointermove", "pointerdown"]) $("painel").addEventListener(ev, e => { const g = e.target.closest?.(".gcamp svg"); if (g) gcMostrar(g, e); });
$("painel").addEventListener("change", e => {
  if (e.target.id === "mFil") { mv.fil = e.target.value; mv.sel = null; mv.lim = 50; $("mLista").innerHTML = buscaLista(); }
  if (e.target.id === "mPot") { mv.pot = +e.target.value; mv.sel = null; mv.lim = 50; $("mLista").innerHTML = buscaLista(); }
  if (e.target.id === "mOrd") { mv.ord = e.target.value; mv.sel = null; mv.lim = 50; $("mLista").innerHTML = buscaLista(); }
  if (e.target.id === "somSel") { ligaSom(e.target.value === "1"); return; }
  if (e.target.id === "repSel") { escolherReplay(G, +e.target.value); salvar(); return; }
  if (e.target.id === "campoSel") { escolherCampinho(G, e.target.value === "1"); salvar(); return; }
  if (e.target.id === "est") { mudarEstrategia(G, e.target.value); render(); salvar(); }
  if (e.target.id === "estVivo" && G.partida) { mudarEstrategiaAoVivo(G, e.target.value); salvar(); atualizarVivo(); }
  if (e.target.id === "capSel") { escolherCapitao(G, e.target.value === "" ? null : +e.target.value); salvar(); render(); return; }
  if (/^ord[0-4]$/.test(e.target.id)) { ordemPenaltis(G, +e.target.id[3], e.target.value === "" ? null : +e.target.value); salvar(); render(); return; }
  if (e.target.id === "cobPen" || e.target.id === "cobFal") { escolherCobrador(G, e.target.id === "cobPen" ? "pen" : "fal", e.target.value === "" ? null : +e.target.value); salvar(); }
  if (e.target.id === "form") { mudarFormacao(G, e.target.value); render(); salvar(); }
  if (e.target.id === "impArq" && e.target.files[0]) {
    // lê primeiro e só depois limpa o campo: no iPhone, limpar antes faz o navegador perder o acesso ao arquivo escolhido
    const campo = e.target, f = campo.files[0];
    lerArquivo(f).then(carregarCodigo)
      .catch(err => { const m = $("jogoMsg"); if (m) m.textContent = `Não consegui ler esse arquivo${err?.name ? ` (${err.name})` : ""}. Tente abri-lo de novo.`; })
      .finally(() => { campo.value = ""; });  // limpo depois, para dar para escolher o mesmo arquivo outra vez
  }
});
export function importarCSV(t) {
  const linhas = t.replace(/^﻿/, "").trim().split(/\r?\n/); if (linhas.length < 12) return "Cole o CSV completo, com cabeçalho.";
  const sep = (linhas[0].match(/;/g) || []).length > (linhas[0].match(/,/g) || []).length ? ";" : ",";
  const split = l => { const o = []; let c = "", q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
  const cab = split(linhas[0]).map(x => x.trim().toLowerCase()), ix = k => cab.indexOf(k);
  if (ix("clube") < 0 || ix("nome") < 0 || ix("forca") < 0 || ix("setor") < 0) return "O CSV precisa das colunas clube, nome, setor e forca.";
  const base = linhas.slice(1).map(l => { const v = split(l), g = k => (v[ix(k)] ?? "").trim(); return {c: g("clube").toUpperCase(), n: g("nome"), num: g("numero"), pos: POS_STD[g("setor").toUpperCase()] || g("posicao") || g("setor"), s: g("setor").toUpperCase(), i: g("idade") === "" ? null : +g("idade"), f: +g("forca"), pot: +(g("potencial") || g("forca")), hab: habDe(g("carac1"), g("carac2"), g("caracteristicas"))}; }).filter(p => CLUBES[p.c] && "GDMA".includes(p.s) && p.f > 0 && p.n);
  const clubes = new Set(base.map(p => p.c));
  if (clubes.size < 40) return `Encontrei jogadores de ${clubes.size} clubes; o jogo precisa dos 40.`;
  return base;
}
