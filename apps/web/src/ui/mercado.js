// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {ESTADIOS} from "@dados";
import {G} from "../estado.js";
import {MOT, faixaDe, idadeEm} from "@jogo/motor/engine/nucleo";
import {classificacao} from "@jogo/motor/engine/tabela";
import {divDe, forcaTime} from "@jogo/motor/engine/temporada";
import {ultimaTemp} from "@jogo/motor/engine/entressafra";
import {ECO, LIVRE, anoBase, capEstadio, cotaTV, elencoDe, folhaMes, novoBalanco, porte, r1} from "@jogo/motor/engine/mercado";
import {janelaAberta} from "@jogo/motor/engine/negociacao";
import {reais, virg1} from "@jogo/motor/engine/propostas";
import {ESTRUT, INV, custoClube, custoInv, custoManut, estrutDoAno, nivelInv, obraDe, semEspaco} from "@jogo/motor/engine/financas";
import {pelo} from "@jogo/motor/engine/emprestimos";
import {PAT_TIPOS, descPat, valoresPat} from "@jogo/motor/engine/patrocinio";
import {vencendo} from "@jogo/motor/engine/pretemporada";
import {selo, sw} from "./base.js";
import {esc, nomeC} from "@jogo/motor/texto";
import {psHTML} from "./render.js";
import {previsaoHTML} from "./negociacoes.js";
import {conta} from "./painel.js";

// ---------- aba Mercado: caixa, propostas, contratos, busca de jogadores e agentes livres ----------
export const mi = x => isFinite(x) ? reais(x) : "–";
export const salCurto = x => x >= 1000 ? `${virg1(x / 1000)} mi` : `${x} mil`;
export const semAcento = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// estado da aba (não vai para o jogo salvo)
export const mv = {aba: "elenco", sel: null, set: "A", fil: "todos", nome: "", msg: "", conf: null, pre: null, pot: 0, ord: "forca", lim: 50};
export const ORD_MERC = [["forca", "Overall"], ["pot", "Potencial"], ["novos", "Mais novos"], ["velhos", "Mais velhos"]];
export const momento = () => `${G.fase}|${G.merc?.dia ?? ""}|${G.rod}`;
export function janelaTxt() {
  if (G.fase === "mercado") return `Janela aberta · pré-temporada, dia ${G.merc.dia} de ${G.merc.dias}`;
  if (janelaAberta(G)) return `Janela aberta até a rodada ${ECO.janela[1] + 1}`;
  if (G.fase === "liga" && G.rod < ECO.janela[0]) return `Janela fechada · abre depois da rodada ${ECO.janela[0]}`;
  return "Janela fechada · abre na pré-temporada";
}
export function balancoHTML(b, cx) {
  const rec = r1(b.tv + (b.pat || 0) + b.bil + b.prem + b.vend), des = r1(b.sal + b.comp + (b.cus || 0) + (b.man || 0) + (b.inv || 0)), sal = r1(rec - des);
  const l = (r, v, cls = "") => `<tr class="${cls}"><td>${r}</td><td class="n">${mi(v)}</td></tr>`;
  return `<table class="bal"><tbody>${l("Cota de TV", b.tv)}${l("Patrocínio", b.pat || 0)}${l("Bilheteria", b.bil)}${l("Premiação", b.prem)}${l("Vendas", b.vend)}${l("Receitas", rec, "tot")}` +
    `${l("Salários e multas", b.sal)}${l("Custos do clube", b.cus || 0)}${l("Manutenção", b.man || 0)}${b.inv ? l("Investimentos", b.inv) : ""}${l("Compras", b.comp)}${l("Despesas", des, "tot")}${l("Saldo", sal, "tot " + (sal < 0 ? "neg" : "pos"))}${cx != null ? l("Caixa no fim", cx, "tot") : ""}</tbody></table>`;
}
// custos do clube e as próximas manutenções das estruturas
export function custosHTML() {
  const s = G.clube, t0 = G.temp + 1, prox = [0, 1, 2].map(n => { const k = estrutDoAno(s, t0 + n); return `${t0 + n}: ${ESTRUT[k][1]}, ${mi(custoManut(G, s, k))}`; });
  return `<details class="mini"><summary>Custos do clube e manutenção</summary><p>Custos do clube: <b>${mi(custoClube(G, s))}</b> por temporada (funcionários, viagens, concentração, departamento médico), pagos a cada rodada. São ${Math.round(ECO.custo[porte(s)] * 100)}% das receitas de TV, patrocínio e bilheteria: quanto maior o clube, maior a estrutura.</p>` +
    `<p>Manutenção das estruturas, paga no começo de cada temporada (uma por vez, em rodízio):</p><ul class="manut">${prox.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="muted">Na Série B a manutenção custa 40% menos.</p></details>`;
}
export function caixaHTML() {
  const cx = G.cx[G.clube] ?? 0, n = elencoDe(G, G.clube).length;
  const fol = folhaMes(G, G.clube), num = (v, un, pre = "") => `${pre ? `<i>${pre}</i>` : ""}${v}<i>${un}</i>`;
  const cxTxt = Math.abs(cx) >= 0.95 ? num(virg1(cx), " mi", "R$ ") : num(Math.round(cx * 1000), " mil", "R$ ");
  return `<section class="card sec mcx"><div class="mcx-n"><div><small>Caixa</small><b class="${cx < 0 ? "neg" : ""}">${cxTxt}</b></div><div><small>Folha salarial</small><b>${fol >= 1000 ? num(virg1(fol / 1000), " mi/mês") : num(fol, " mil/mês")}</b></div><div><small>Elenco</small><b class="${n > ECO.max ? "neg" : ""}">${num(n, "/" + ECO.max)}</b></div></div>` +
    `<p class="jan${janelaAberta(G) ? " on" : ""}">${esc(janelaTxt())}</p>` +
    (cx < 0 ? `<p class="negt">Caixa negativo: não dá para comprar nem contratar. Venda ou dispense jogadores para equilibrar.</p>` : "") +
    (n > ECO.max ? `<p class="negt">O elenco passou do limite de ${ECO.max}: para contratar, venda ou dispense antes.</p>` : "") +
    previsaoHTML() + `<details class="mini"><summary>Receitas e despesas da temporada</summary>${balancoHTML(G.bal || novoBalanco())}<p class="muted">Cota de TV de ${mi(cotaTV(G, G.clube))} por temporada, patrocínio, salários e custos do clube pagos a cada rodada; bilheteria nos jogos em casa. A premiação do campeonato e o bônus do patrocínio por meta são pagos no fim da temporada.</p></details>${custosHTML()}</section>`;
}
// investimentos no clube: estádio, categoria de base e comissão técnica (cada um com o que muda e o custo; confirmação antes de gastar)
export function investHTML() {
  const s = G.clube, cx = G.cx[s] ?? 0, cap = capEstadio(s, G), obra = obraDe(G, s), alvo = Math.max(cap, obra), nova = Math.min(INV.est.max, alvo + INV.est.passo);
  const nivel = n => `<span class="niv" aria-label="nível ${n} de ${INV.niveis}">${Array.from({length: INV.niveis}, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;
  const conf = (k, custo, extra) => mv.invC === k
    ? `<div class="inv-conf" role="alertdialog" aria-label="Confirmar investimento"><p>Investir <b>${reais(custo)}</b> agora? O caixa fica em ${reais(r1(cx - custo))}${extra ? ` e os custos do clube sobem ${reais(extra)} por temporada` : ""}.</p><div class="tools"><button type="button" data-invno="1">Cancelar</button><button type="button" class="pri" data-invok="${k}">Investir</button></div></div>`
    : `<button type="button" class="inv-b" data-inv="${k}" ${custo > cx ? "disabled" : ""}>${k === "est" ? `Ampliar: +${(nova - alvo).toLocaleString("pt-BR")} lugares` : `Subir para o nível ${nivelInv(G, s, k) + 1}`} · ${reais(custo)}</button>${custo > cx ? `<p class="muted">Falta caixa: custa ${reais(custo)}.</p>` : ""}`;
  // público dos jogos em casa nesta temporada: ajuda a ver se vale ampliar
  const js = (G.camp || []).filter(c => c.casa && c.pu), med = js.length ? Math.round(js.reduce((a, c) => a + c.pu, 0) / js.length) : 0, lot = js.filter(c => c.pu >= c.cp * 0.97).length;
  const pub = js.length ? `Nesta temporada: média de ${med.toLocaleString("pt-BR")} torcedores (${Math.round(med / cap * 100)}% da capacidade), ${lot} de ${js.length} ${js.length === 1 ? "jogo lotado" : "jogos lotados"}.` : "O público dos jogos em casa desta temporada aparece aqui.";
  const custoEst = r1((nova - alvo) / 1000 * INV.est.porMil), extraEst = r1((nova - alvo) / 1000 * INV.est.anualMil);
  const est = `<div class="inv-i"><h4>Estádio</h4><p>${esc(ESTADIOS[s]?.[0] || "Estádio")}: <b>${cap.toLocaleString("pt-BR")} lugares</b>${obra > cap ? `. Ampliação para ${obra.toLocaleString("pt-BR")} pronta para a temporada ${G.temp + 1}` : ""}.</p><p class="muted">${pub} Mais lugares rendem mais nos jogos grandes e nos clássicos; a manutenção do estádio cresce com ele.</p>` +
    (alvo >= INV.est.max ? `<p class="muted">Chegou ao limite de ${INV.est.max.toLocaleString("pt-BR")} lugares.</p>` : conf("est", custoEst, extraEst)) + `</div>`;
  const nbs = nivelInv(G, s, "base"), nco = nivelInv(G, s, "com");
  const base = `<div class="inv-i"><h4>Categoria de base ${nivel(nbs)}</h4><p class="muted">${nbs ? `Hoje: jovens revelados com +${virg1(1.5 * nbs)} de força e de potencial, ${8 + 2 * nbs}% de chance de joia${nbs >= 3 ? " e um jovem a mais por ano" : ""}.` : "Sem investimento: jovens no padrão do clube."} A base revela jovens uma vez por ano, na pré-temporada.</p>` +
    (nbs >= INV.niveis ? `<p class="muted">Nível máximo.</p>` : conf("base", INV.base.custo[nbs], INV.base.anual)) + `</div>`;
  const com = `<div class="inv-i"><h4>Comissão técnica ${nivel(nco)}</h4><p class="muted">${nco ? `Hoje: ${4 * nco}% menos cansaço no jogo, ${6 * nco}% menos desgaste em semana de dois jogos, ${7 * nco}% menos lesões e ${6 * nco}% menos tempo de recuperação.` : "Preparação física e departamento médico no padrão."} Cada nível: 4% menos cansaço, 6% menos desgaste, 7% menos lesões e 6% menos tempo fora.</p>` +
    (nco >= INV.niveis ? `<p class="muted">Nível máximo.</p>` : conf("com", INV.com.custo[nco], INV.com.anual)) + `</div>`;
  return `<details class="card sec inv" id="invBox"${mv.invA ? " open" : ""}><summary><h3>Investir no clube</h3><span class="muted">Estádio, categoria de base e comissão técnica${custoInv(G, s) ? ` · ${reais(custoInv(G, s))} por temporada nos custos` : ""}</span></summary>${est}${base}${com}</details>`;
}
// contratos que terminam no fim da temporada: da rodada 30 até a virada, um quadro na aba Mercado (antes, um aviso depois do jogo)
export function contratosHTML() {
  if (!((G.fase === "liga" && G.rod >= 30) || ["playoff", "final", "fim"].includes(G.fase))) return "";
  const v = vencendo(G), k = v.length; if (!k) return "";
  const env = new Set((G.neg || []).filter(x => x.t === "renova" && (x.st === "env" || x.st === "contra")).map(x => x.id));
  return `<section class="card sec vence"><h3>${k === 1 ? "1 contrato termina" : `${k} contratos terminam`} no fim da temporada</h3>` +
    `<p class="muted">Renove ou ${k === 1 ? "ele vira agente livre" : "eles viram agentes livres"} quando a temporada acabar. Toque no nome para abrir a renovação.</p>` +
    `<div class="vence-l">${v.map(p => `<button type="button" data-renov="${p.id}"><b>${esc(p.n)}</b><small>${esc(p.pos)} · ${Math.round(p.ce)}${env.has(p.id) ? " · proposta enviada" : ""}</small></button>`).join("")}</div></section>`;
}
// patrocínio: as três ofertas (até a rodada 1) ou o contrato assinado, com o andamento do bônus
export function patHTML() {
  const P = G.pat; if (!P) return "";
  // o mercado de patrocínio do ano: aquecido, estável ou em baixa
  const clima = P.clima == null ? "" : P.clima >= 1.08 ? `Mercado de patrocínio aquecido em ${P.temp}: propostas uns ${Math.round((P.clima - 1) * 100)}% acima do normal. `
    : P.clima <= 0.92 ? `Mercado de patrocínio em baixa em ${P.temp}: propostas uns ${Math.round((1 - P.clima) * 100)}% abaixo do normal. ` : `Mercado de patrocínio estável em ${P.temp}. `;
  if (P.ok) {
    const o = P.ok, d = divDe(G, G.clube), pos = classificacao(G, d).findIndex(x => x.s === G.clube) + 1, vits = G.camp.filter(c => c.r === "V").length, gols = G.camp.reduce((a, c) => a + (c.gp || 0), 0);
    const st = o.bonus || o.tit ? (G.rod ? ` Hoje: ${pos}º lugar.` : "") : o.vit ? ` ${conta(vits, "vitória", "vitórias")} até agora: ${mi(r1(vits * o.vit))} de bônus.`
      : o.gol ? ` ${conta(gols, "gol", "gols")} no campeonato até agora: ${mi(r1(gols * o.gol))} de bônus.` : o.fase ? ` Bônus da Copa até agora: ${mi(o.bon || 0)}.`
      : o.luvas ? " As luvas já entraram no caixa." : o.ate ? (o.ano2 ? ` Segunda temporada do contrato, com o valor de ${o.ate - 1} travado.` : ` Vale também para ${o.ate}, com o mesmo valor.`) : "";
    return `<section class="card sec mpat"><h3>Patrocínio ${P.temp}</h3><p><b>${esc(o.n)}</b>${o.auto ? " (ficou a oferta fixa, sem escolha até a rodada 1)" : ""}: ${descPat(o, mi)}. A parte fixa é paga a cada rodada.${st}</p></section>`;
  }
  return `<section class="card sec mpat"><h3>Patrocínio ${P.temp}</h3><p class="muted">${clima}Escolha antes da rodada 1. As ofertas acompanham a força do time titular (hoje ${virg1(forcaTime(G, G.clube))}): reforços aumentam o valor. Sem escolha, fica a oferta de valor fixo.</p>` +
    P.of.map((o, k) => { const v = valoresPat(G, o);
      return `<div class="pof"><div><span class="ptp">${esc(PAT_TIPOS[o.t] || "")}</span><b>${esc(o.n)}</b><small>${descPat(v, mi)}</small></div><button type="button" class="pri" data-pat="${k}">Assinar</button></div>`; }).join("") + `</section>`;
}
// linha de jogador do mercado: posição, nome, força e três colunas (contrato, salário e valor; ou pedido, salário e valor)
// potencial: o maior overall da carreira. Até os 23 anos, o teto que pode alcançar crescendo; depois, o maior que já teve
export const cresceAinda = p => { const i = idadeEm(p, anoBase(G)); return i != null && i <= MOT.cresceAte; };
export const potCarreira = p => Math.max(Math.round(p.ce), Math.round(p.mx ?? p.ce), cresceAinda(p) ? p.pot : 0);
// overall (com a faixa que pode atingir na temporada, pela forma) e potencial da carreira
export function ovPotHTML(p) {
  const fx = faixaDe(p, anoBase(G)), lo = Math.max(1, Math.round(p.ce - fx)), hi = Math.min(99, Math.round(p.ce + fx)), pt = potCarreira(p);
  return `<span class="f op"><span class="opc">${selo(Math.round(p.ce))}<small title="faixa da temporada">${lo}–${hi}</small></span><span class="opc pt${pt > Math.round(p.ce) && cresceAinda(p) ? " cresce" : ""}" title="${cresceAinda(p) ? "o teto que pode alcançar crescendo" : "o maior overall da carreira"}">${selo(pt)}<small>potencial</small></span></span>`;
}
export function linhaMerc(p, attr, cols, sel) {
  const idade = idadeEm(p, anoBase(G)), outro = p.c !== G.clube;
  const clube = !outro ? "" : p.c === LIVRE ? "sem clube" : nomeC(p.c);
  const info = [clube, idade != null ? idade + " anos" : "", ultimaTemp(G, p) ? "última temporada" : "", p.ep ? (outro ? `emprestado ${pelo(p.ep)}` : `emprestado ${pelo(p.ep)}`) : "", !outro && (G.lst || []).includes(p.id) ? "negociável" : "", !outro && !p.ep && semEspaco(G, p) ? "pouco espaço" : ""].filter(Boolean).join(" · ");
  return `<button type="button" class="pr mr${sel ? " on" : ""}" ${attr}="${p.id}" aria-expanded="${sel}">${psHTML(p)}<span class="nm"><b>${esc(p.n)}</b><small>${outro && p.c !== LIVRE ? sw(p.c) : ""}${esc(info)}</small></span>${ovPotHTML(p)}` +
    `<span class="sts">${cols.map(([v, r, cls]) => `<span class="c${cls ? " " + cls : ""}"><b>${v}</b><small>${r}</small></span>`).join("")}</span></button>`;
}
