// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {BASE, G, S, setBASE, setG} from "../estado.js";
import {CLUBES, POS_STD, habDe} from "@jogo/motor/data/base";
import {disp, escalarAuto} from "@jogo/motor/engine/nucleo";
import {ficarSem, papel, trocar} from "@jogo/motor/engine/partida";
import {improvisarGoleiro, semGoleiro, trocarPorGoleiro} from "@jogo/motor/engine/goleiro";
import {iniciarPerna, iniciarRodada, ladoDe, minhaPartida, pendente, rodarAte} from "@jogo/motor/engine/rodada";
import {concluirPerna, envolvidoPlayoff, novoJogo} from "@jogo/motor/engine/temporada";
import {entressafra} from "@jogo/motor/engine/entressafra";
import {elencoDe, insatisfeito, salMercado} from "@jogo/motor/engine/mercado";
import {janelaAberta} from "@jogo/motor/engine/negociacao";
import {aceitarContra, alternarLista, confirmarNegocio, dispensar, enviarProposta, quandoResposta, responderOferta} from "@jogo/motor/engine/propostas";
import {investir} from "@jogo/motor/engine/financas";
import {liberarBase, promoverBase} from "@jogo/motor/engine/categoria-base";
import {devolver} from "@jogo/motor/engine/emprestimos";
import {assinarPat} from "@jogo/motor/engine/patrocinio";
import {avancarDia, doC, iniciarTemporada, noC} from "@jogo/motor/engine/pretemporada";
import {copaPendente, iniciarCopa, jogarCopa, naCopa} from "@jogo/motor/engine/copa";
import {trocarClube} from "@jogo/motor/engine/diretoria";
import {$, faltaTxt, faltamQtd} from "./base.js";
import {nomeC} from "@jogo/motor/texto";
import {abaPadrao, render, topo} from "./render.js";
import {rodarNarrando} from "./narrador.js";
import {MIN_MS, apitoFinal, atualizarVivo, continuar, iniciarRelogio, obrigFeita, pausar, tick, vv} from "./vivo.js";
import {mv} from "./mercado.js";
import {buscaLista, negDe} from "./negociacoes.js";
import {desenharFicha, fv} from "./ficha.js";
import {conta} from "./painel.js";
import {gcMostrar} from "./campanha.js";
import {BASE0, salvar} from "../save/persistencia.js";
import {abrirDaLista, apagarDaLista, carregarCodigo, codigoDoJogo, guardarNaLista, lerArquivo, listaHTML, salvarJogo, toast} from "../save/jogos-salvos.js";

// ---------- ações ----------
document.addEventListener("toggle", e => { if (e.target.id === "invBox") mv.invA = e.target.open; }, true);
$("tabs").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; S.aba = b.dataset.t; S.ultAba = null; mv.sel = null; mv.conf = null; scrollTo(0, 0); render(); });
$("jogar").addEventListener("click", () => {
  // pular para o fim: o resto da partida é simulado na hora (lesões trocadas automaticamente)
  if (G.partida) { G.aviso = ""; rodarNarrando(G, 90); apitoFinal(); return; }
  // fim da rodada: volta à preparação (Escalação, Tabela, Carreira) e esconde a aba Jogo
  // (no playoff sem o seu time, depois da ida o botão já começa a volta)
  if (G.modo === "jogo" && !(G.fase === "playoff" && !envolvidoPlayoff(G) && G.po.perna === 1)) { G.modo = "prep"; G.aviso = ""; S.aba = abaPadrao(); render(); salvar(); scrollTo(0, 0); return; }
  const jogavel = G.fase === "liga" || G.fase === "playoff" || G.fase === "final";
  G.aviso = "";
  if (jogavel) {
    // a partida começa ao vivo: todos os jogos da rodada andam juntos, minuto a minuto
    // (no playoff sem o seu time, você assiste aos dois jogos da Série B; os resultados das duas pernas ficam juntos)
    if (G.fase === "playoff" && !envolvidoPlayoff(G) && G.po.perna === 0) G.ult = null;
    if (G.fase === "final") iniciarCopa(G);  // a final: o seu jogo, ou assistir à final sem o seu time
    else if (G.fase === "liga") { if (copaPendente(G) && !naCopa(G)) jogarCopa(G); if (copaPendente(G)) iniciarCopa(G); else iniciarRodada(G); } else iniciarPerna(G);
    G.modo = "jogo"; S.aba = "jogo"; iniciarRelogio(); render(); salvar(); scrollTo(0, 0); return;
  }
  mv.sel = null; mv.conf = null; mv.vendas = null;
  if (G.fase === "mercado") {
    // pré-temporada: um dia por toque (a IA negocia e faz propostas); no último, começa a temporada
    if (G.merc.dia < G.merc.dias) avancarDia(G); else { iniciarTemporada(G); S.aba = "esc"; }
  }
  else entressafra(G);
  G.esc = G.esc.filter(id => disp(G.P[id]));
  if (G.esc.length < 11) G.esc = escalarAuto(G, G.clube, G.form, G.esc);
  if (jogavel) { G.modo = "jogo"; S.aba = "jogo"; } else S.aba = abaPadrao();
  render(); salvar(); scrollTo(0, 0);
});
// segundo botão da barra de baixo: assistir à fase da Copa sem o seu time, ou pular a pré-temporada
$("pickTudo").addEventListener("click", () => {
  if (G && !G.partida && G.modo !== "jogo" && copaPendente(G) && !naCopa(G)) {
    // assistir à fase da Copa: os jogos ao vivo (0,15 s por minuto), depois os resultados e as manchetes
    G.aviso = ""; iniciarCopa(G); G.modo = "jogo"; S.aba = "jogo"; iniciarRelogio(); render(); salvar(); scrollTo(0, 0); return;
  }
  // pré-temporada: passa os dias que faltam e começa a temporada
  if (!G || G.fase !== "mercado" || G.partida) return;
  G.aviso = ""; mv.sel = null; mv.conf = null; mv.vendas = null;
  while (G.merc.dia < G.merc.dias) avancarDia(G);
  iniciarTemporada(G); S.aba = "esc";
  render(); salvar(); scrollTo(0, 0);
});
// dedo na barra de controles do jogo: segura o relógio até soltar (no máximo 1,5 s)
$("painel").addEventListener("pointerdown", e => { if (e.target.closest("#vivoTools")) { vv.toque = true; clearTimeout(vv.tq); vv.tq = setTimeout(() => vv.toque = false, 1500); } });
for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, () => { if (vv.toque) setTimeout(() => vv.toque = false, 60); });
$("painel").addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  if (G && G.partida) {
    const P = minhaPartida(G), l = P ? ladoDe(P, G.clube) : null;  // assistindo ao playoff: não há jogo seu
    if (t.id === "vivoPausa") { pausar("manual"); atualizarVivo(); topo(G.clube); return; }
    if (t.id === "vivoDisp" && P && P.pen) { P.penK = P.pen.seq.length; apitoFinal(); return; }  // pular a disputa: vai direto ao resultado
    // velocidade: 1x, 2x e 4x (vale para os próximos jogos também)
    if (t.id === "vivoVel") { G.vel = {1: 2, 2: 4, 4: 1}[G.vel || 1]; if (vv.timer) { clearInterval(vv.timer); vv.timer = setInterval(tick, MIN_MS / G.vel); } atualizarVivo(); salvar(); return; }
    // pular para o fim: o resto da partida é simulado na hora (trocas obrigatórias feitas automaticamente)
    if (t.id === "vivoPular") {
      G.aviso = ""; rodarNarrando(G, 90);
      if (!P && G.partida.tipo === "playoff" && G.po.perna === 0) { concluirPerna(G, true); iniciarPerna(G); rodarAte(G, 90, false); }  // fim do playoff: ida e volta
      apitoFinal(); return;
    }
    if (t.id === "vivoSeguir") { continuar(); return; }
    if (t.id === "vivoTrocas") { if (!vv.pausa) pausar("manual"); vv.painel = true; vv.sel = null; atualizarVivo(); topo(G.clube); $("vivoTroca").scrollIntoView({block: "start"}); return; }
    if (t.id === "vivoFechar") { vv.painel = false; atualizarVivo(); return; }
    if (t.dataset.sai) { vv.sel = +t.dataset.sai; atualizarVivo(); return; }
    if (t.dataset.entra && vv.sel != null) {
      if (trocar(G, P, l, vv.sel, +t.dataset.entra, G.partida.min)) {
        P.pend = P.pend.filter(id => id !== vv.sel); vv.sel = null;
        if (vv.pausa === "lesao" && !pendente(G)) { pausar("manual"); vv.painel = false; }
        salvar();
      }
      atualizarVivo(); topo(G.clube); return;
    }
    if (t.id === "vivoSem") {
      const id = P.pend[0], gol = papel(G, P.L[l], id) === "G";
      ficarSem(P, l, id, "les"); P.pend = P.pend.slice(1);
      if (gol) semGoleiro(G, P, l, id, G.partida.min, true);  // saiu o goleiro: alguém tem de ir para o gol
      obrigFeita(P); salvar(); atualizarVivo(); return;
    }
    // goleiro expulso: quem sai para o goleiro entrar, o goleiro que entra, ou quem vai para o gol
    if (t.dataset.saig) { vv.sel = +t.dataset.saig; atualizarVivo(); return; }
    if (t.dataset.entrag || t.dataset.gol || t.id === "vivoSemGol") {
      const m = G.partida.min, feito = t.id === "vivoSemGol" || (t.dataset.gol ? improvisarGoleiro(G, P, l, P.golPend, +t.dataset.gol, m) : vv.sel != null && trocarPorGoleiro(G, P, l, P.golPend, vv.sel, +t.dataset.entrag, m));
      if (feito) { P.golPend = null; obrigFeita(P); salvar(); }
      atualizarVivo(); topo(G.clube); return;
    }
    return;
  }
  // assumir outro clube (demitido ou convidado)
  if (G && t.dataset.assume) {
    const s = t.dataset.assume;
    if ((G.dem?.ofs || []).includes(s) || ((G.conv || []).includes(s) && G.fase === "fim")) { G.aviso = trocarClube(G, s); mv.sel = null; S.aba = abaPadrao(); render(); salvar(); scrollTo(0, 0); }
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
    if (d.rm) { G.neg = (G.neg || []).filter(x => x.k !== +d.rm); render(); salvar(); return; }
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
    if (d.devol) { const p = G.P[+d.devol]; if (p?.ep && p.c === G.clube) { const de = p.ep; devolver(G, p); mv.sel = null; fim({msg: `${p.n} voltou ${noC(de)}.`}); } return; }
    if (d.volta) { const p = G.P[+d.volta]; if (p?.ep === G.clube && janelaAberta(G)) { const de = p.c; devolver(G, p); fim({msg: `${p.n} voltou ${doC(de)} e está de novo no seu elenco.`}); } return; }
  }
  if (t.dataset.id) {
    G.autoEsc = false; const id = +t.dataset.id;
    if (G.esc.includes(id)) G.esc = G.esc.filter(x => x !== id);
    else if (G.esc.length < 11) {
      // as vagas que sobram têm de dar para o mínimo (1 goleiro, 3 defensores e 2 meio-campistas)
      const nova = G.esc.concat(id);
      if (faltamQtd(nova) <= 11 - nova.length) G.esc = nova; else S.avisoEsc = `Antes, escolha ${faltaTxt(G.esc)}: o time precisa de pelo menos 1 goleiro, 3 defensores e 2 meio-campistas.`;
    }
    render(); salvar(); return;
  }
  if (t.dataset.d) { S.divTab = t.dataset.d; render(); return; }
  if (t.dataset.c) {
    S.escolha = t.dataset.c;
    for (const c of $("painel").querySelectorAll(".cb")) c.setAttribute("aria-pressed", c.dataset.c === S.escolha);
    const bt = $("comecar"); if (bt) { bt.disabled = false; bt.textContent = "Começar com " + nomeC(S.escolha); }
    return;
  }
  if (t.id === "auto") { G.esc = escalarAuto(G, G.clube, G.form); render(); salvar(); }
  if (t.id === "autoTog") { G.autoEsc = G.autoEsc === false; render(); salvar(); }
  if (t.id === "comecar" && S.escolha) { S.regrasDe = S.escolha; render(); scrollTo(0, 0); return; }
  if (t.id === "regrasVolta") { S.regrasDe = null; render(); scrollTo(0, 0); return; }
  if (t.id === "regrasOk" && S.regrasDe) {
    if (G) guardarNaLista(G);  // a carreira que estava aberta fica na lista de jogos salvos
    setG(novoJogo(BASE, S.regrasDe, BASE !== BASE0)); G.modo = "prep"; S.trocando = false; S.regrasDe = null; S.aba = "esc";
    G.aviso = "Monte o time aqui e toque em Jogar rodada 1. Antes, escolha o patrocínio na aba Mercado. As regras continuam na aba Carreira.";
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
  if (e.target.id === "est") { G.est = e.target.value; render(); salvar(); }
  if (e.target.id === "estVivo" && G.partida) { const P = minhaPartida(G); P.L[ladoDe(P, G.clube)].est = e.target.value; salvar(); atualizarVivo(); }
  if (e.target.id === "capSel") { G.cap = e.target.value === "" ? null : +e.target.value; salvar(); render(); return; }
  if (/^ord[0-4]$/.test(e.target.id)) { G.cob ||= {}; const o = G.cob.ord = (G.cob.ord || [null, null, null, null, null]).slice(0, 5), i = +e.target.id[3], v = e.target.value === "" ? null : +e.target.value; for (let k = 0; k < 5; k++) if (o[k] === v && v != null) o[k] = null; o[i] = v; salvar(); render(); return; }
  if (e.target.id === "cobPen" || e.target.id === "cobFal") { G.cob ||= {}; G.cob[e.target.id === "cobPen" ? "pen" : "fal"] = e.target.value === "" ? null : +e.target.value; salvar(); }
  if (e.target.id === "form") { G.form = e.target.value; G.esc = escalarAuto(G, G.clube, G.form); render(); salvar(); }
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
