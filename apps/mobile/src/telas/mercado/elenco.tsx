// Seu elenco, por setor: o toque num jogador abre as ações (renovar ou ajustar o salário, ver a ficha, listar como
// negociável, dispensar com confirmação, emprestar); emprestado: devolver. No fim, os seus emprestados a outros clubes e a
// categoria de base (promover ou liberar). Versão web: elencoMercHTML, acoesMeu, emprestadosHTML e baseHTML em
// negociacoes.js; .macoes, .mbase e .memp em 07-jogo.css.
import {useState, type ReactNode} from "react";
import {StyleSheet, View} from "react-native";
import {idadeEm} from "@jogo/motor/engine/nucleo";
import {ultimaTemp} from "@jogo/motor/engine/entressafra";
import {ECO, anoBase, elencoDe, insatisfeito, salMercado, ultimoAno} from "@jogo/motor/engine/mercado";
import {janelaAberta, movidos} from "@jogo/motor/engine/negociacao";
import {alternarLista, dispensar, enviarProposta, erroElenco, multaDe, quandoResposta, salTxt} from "@jogo/motor/engine/propostas";
import {aoC, erroEmprestimo, pelo} from "@jogo/motor/engine/emprestimos";
import {liberarBase, promoverBase} from "@jogo/motor/engine/categoria-base";
import {devolverEmprestado, trazerDeVolta} from "@jogo/motor/comandos";
import {SETORES, conta, mi, negDe, temporadas} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import type {Jogador, Jogo} from "@jogo/motor/tipos";
import {Seletor, T} from "../../componentes";
import {useCores} from "../../tema";
import {mudarUi} from "../../ui";
import {fazer, mudarMv, mv} from "./estado";
import {B, Bt, BtPerigo, ComCamisa, Ferramentas, Gr, Par, Prop, useCoresMerc, useLinhasMerc} from "./comuns";
import {colsMeu, espaco, garoto, opsAnos, opsSal} from "./logica";
import {useAosPoucos} from "../../aosPoucos";

/** abre a ficha do jogador */
export const verFicha = (id: number) => mudarUi(u => { u.ficha = id; u.fichaCmp = null; });
/** abre ou fecha as ações de um jogador da lista */
export const tocarLinha = (id: number) => mudarMv(m => { m.sel = m.sel === id ? null : id; m.conf = null; if (m.pre?.id !== id) m.pre = null; });

export function ElencoMerc({G}: {G: Jogo}) {
  const el = elencoDe(G, G.clube), ult = el.filter(p => ultimoAno(G, p)).length, ins = el.filter(p => insatisfeito(G, p) && !negDe(G, p.id, "renova")).length, nl = (G.lst || []).length;
  const res = [(G.base || []).length ? `${conta(G.base.length, "jovem", "jovens")} na base` : "", ult ? `${conta(ult, "jogador", "jogadores")} em último ano de contrato` : "",
    ins ? `${conta(ins, "insatisfeito", "insatisfeitos")} com o salário` : "", nl ? `${conta(nl, "negociável", "negociáveis")}` : ""].filter(Boolean).join(" · ") || "Nenhum contrato no último ano";
  // proposta do salário de mercado a todos os insatisfeitos de uma vez
  const ajTodos = () => fazer(G => {
    const ps = elencoDe(G, G.clube).filter(p => insatisfeito(G, p) && !negDe(G, p.id, "renova"));
    for (const p of ps) enviarProposta(G, "renova", p.id, 0, salMercado(G, p), 0);
    return {msg: `${conta(ps.length, "proposta enviada", "propostas enviadas")}: resposta ${quandoResposta(G)}.`};
  });
  // ao abrir a aba, só as linhas que cabem numa tela; as outras (e os emprestados e a base) logo depois
  const lim = useAosPoucos(el.length, 80), linha = useLinhasMerc();
  let antes = 0;
  return (
    <View testID="merc-elenco">
      <T v="peq" tam={14} muted style={estilos.mres}>{res}. Toque num jogador para propor renovação ou salário, listar como negociável, emprestar ou dispensar. A categoria de base fica no fim da lista.</T>
      {ins ? <Ferramentas style={{marginTop: 10}}><Bt testID="merc-ajtodos" onPress={ajTodos}>{`Propor o salário de mercado ${ins === 1 ? "ao insatisfeito" : `aos ${ins} insatisfeitos`}`}</Bt></Ferramentas> : null}
      {SETORES.map(([st, nome]) => {
        const ps = el.filter(p => p.s === st).sort((a, b) => b.ce - a.ce), ate = Math.max(0, lim - antes);
        antes += ps.length;
        if (!ps.length) return null;
        return (
          <Gr key={st} titulo={nome} qt={ps.length} setor={st} testID={`merc-setor-${st}`}>
            {ps.slice(0, ate).map(p => (
              <View key={p.id}>
                {linha(G, p, colsMeu(G, p), mv.sel === p.id, () => tocarLinha(p.id))}
                {mv.sel === p.id ? <AcoesMeu key={`${p.id}:${mv.pre?.sal ?? ""}`} G={G} p={p} /> : null}
              </View>
            ))}
          </Gr>
        );
      })}
      {lim < el.length ? null : <><Emprestados G={G} /><Base G={G} /></>}
    </View>
  );
}
/** fundo das ações abertas embaixo da linha (.macoes) */
export function Macoes({children, emp, testID}: {children: ReactNode; emp?: boolean; testID?: string}) {
  const c = useCores();
  return <View testID={testID} style={[estilos.macoes, {backgroundColor: c.sel, borderBottomColor: c.line}, emp && {borderTopWidth: 1, borderTopColor: c.line, borderStyle: "dashed"}]}>{children}</View>;
}
/** parágrafo das ações (.macoes p) */
export const Pm = ({children, muted, peso, cor, cheio}: {children: ReactNode; muted?: boolean; peso?: 600 | 700; cor?: string; cheio?: boolean}) =>
  <T v="peq" muted={muted} peso={peso} cor={cor} style={[estilos.pm, cheio && {width: "100%", marginTop: 0}]}>{children}</T>;

/** as ações de um jogador seu */
function AcoesMeu({G, p}: {G: Jogo; p: Jogador}) {
  const x0 = useCoresMerc();
  const sm = salMercado(G, p), erro = erroElenco(G, p), x = negDe(G, p.id, "renova"), lst = (G.lst || []).includes(p.id);
  const ja = ["fim", "mercado"].includes(G.fase) && (p.ct ?? 0) <= G.temp, pre = mv.pre?.id === p.id ? mv.pre : null;
  const sal = opsSal(G, p, pre?.sal), anos = opsAnos(G, p, true), [vSal, setSal] = useState(sal.sel), [vAnos, setAnos] = useState(anos.sel);
  if (p.ep) return (
    <Macoes testID="merc-acoes">
      <Pm>Emprestado {pelo(p.ep)} até o fim da temporada. Você paga o salário: {salTxt(p.sal || 0)}. O contrato dele é com o clube de origem.</Pm>
      <Ferramentas>
        <Bt testID="merc-devol" onPress={() => fazer(G => { const r = devolverEmprestado(G, p.id); if (r) mv.sel = null; return r; })}>{`Devolver ${aoC(p.ep)}`}</Bt>
        <Bt testID="merc-ficha" onPress={() => verFicha(p.id)}>Ver ficha</Bt>
      </Ferramentas>
    </Macoes>
  );
  const es = espaco(G, p), janela = janelaAberta(G), xc = negDe(G, p.id, "cede"), ec = erroEmprestimo(G, "cede", p, undefined);
  const nemp = (G.ofertas || []).filter(o => o.id === p.id && o.t === "emp").length;
  return (
    <Macoes testID="merc-acoes">
      <Pm>Ganha {salTxt(p.sal || 0)}; o de mercado é {salTxt(sm)}.{insatisfeito(G, p) ? <> <B cor={x0.am}>Insatisfeito:</B> ganha menos de 70% do mercado, cai um pouco de fase e ouve propostas.</> : null}</Pm>
      <Pm>Contrato até {p.ct}{ja ? ": termina antes da temporada. Renove até o último dia da pré-temporada, ou ele sai de graça" : ultimoAno(G, p) ? ": último ano (renove até o fim da temporada, ou ele vira agente livre)" : ""}.</Pm>
      {es ? <Pm>{es.txt}.{es.tipo === "quase" ? <> <B cor={x0.am}>Quase não joga:</B> pede bem mais para renovar e pode preferir sair.</> : es.tipo === "pouco" ? <> <B cor={x0.am}>Pouco espaço:</B> pede mais para renovar.</> : null}</Pm> : null}
      {ultimaTemp(G, p) ? <Pm><B>Última temporada da carreira:</B> ele anunciou que se aposenta no fim de {p.apo}, aos {idadeEm(p, p.apo ?? 0)} anos.</Pm> : null}
      {x?.st === "env" ? <Pm peso={600}>Proposta enviada: {salTxt(x.sal)}{x.an ? `, +${temporadas(x.an)}` : ""}. Ele responde {quandoResposta(G)}.</Pm> : <>
        <View style={estilos.nform}>
          <Par rot="Salário"><Seletor rotulo="Salário" testID="merc-rsal" valor={vSal} opcoes={sal.ops} aoMudar={setSal} /></Par>
          <Par rot="Contrato"><Seletor rotulo="Contrato" testID="merc-ranos" valor={vAnos} opcoes={anos.ops} aoMudar={setAnos} /></Par>
        </View>
        <Ferramentas>
          <Bt pri tamPri={15} testID="merc-envr" onPress={() => fazer(G => { const r = enviarProposta(G, "renova", p.id, 0, vSal, vAnos); if (r.ok) mv.pre = null; return r; })}>Enviar proposta</Bt>
        </Ferramentas>
        <Pm muted>Ele responde {quandoResposta(G)}: aceita, pede mais ou recusa. Destaques e titulares pedem um pouco mais.</Pm>
      </>}
      <Ferramentas>
        <Bt testID="merc-ficha" onPress={() => verFicha(p.id)}>Ver ficha</Bt>
        <Bt testID="merc-lst" disabled={!!erro && !lst} onPress={() => fazer(G => alternarLista(G, p.id))}>{lst ? "Tirar da lista de negociáveis" : "Listar como negociável"}</Bt>
        {erro ? null : mv.conf === p.id ? <>
          <BtPerigo testID="merc-disp" onPress={() => fazer(G => { const r = dispensar(G, p.id); if (r.ok) mv.sel = null; mv.conf = null; return r; })}>{`Dispensar e pagar ${mi(multaDe(p))}`}</BtPerigo>
          <Bt testID="merc-cancel" onPress={() => mudarMv(m => { m.conf = null; })}>Cancelar</Bt>
        </> : <Bt testID="merc-dispq" onPress={() => mudarMv(m => { m.conf = p.id; })}>{`Dispensar (multa de ${mi(multaDe(p))})`}</Bt>}
        {janela ? (xc ? <Pm peso={600} cheio>Oferecido por empréstimo: resposta {quandoResposta(G)}.</Pm>
          : nemp ? <Pm peso={600} cheio>{nemp === 1 ? "Uma proposta" : `${nemp} propostas`} de empréstimo por ele em Negociações.</Pm>
          : <Bt testID="merc-cede" disabled={!!ec} onPress={() => fazer(G => enviarProposta(G, "cede", p.id))}>Oferecer por empréstimo</Bt>) : null}
      </Ferramentas>
      {lst ? <Pm muted>Na lista de negociáveis: os clubes interessados fazem propostas{janela ? "" : " quando a janela abrir"}, mais baixas que por quem não está à venda.</Pm> : null}
      {erro ? <Pm muted>Não dá para vender, dispensar nem emprestar: {erro}.</Pm>
        : janela && !xc ? <Pm muted>{ec || `Empréstimo: os clubes onde ele jogaria fazem propostas, e você escolhe. Ele fica lá até o fim da temporada, e o salário fica com esse clube. Jovens crescem mais quando jogam.${movidos(G).has(p.id) ? " Chegou nesta janela: pode sair por empréstimo agora, mas vendido só na próxima janela." : ""}`}</Pm>
        : !janela ? <Pm muted>Empréstimo e venda só com a janela aberta: na pré-temporada e entre as rodadas {ECO.janela[0] + 1} e {ECO.janela[1] + 1}.</Pm> : null}
    </Macoes>
  );
}
/** seus jogadores emprestados a outros clubes */
function Emprestados({G}: {G: Jogo}) {
  const fora = G.P.filter(p => p.ep === G.clube).sort((a, b) => b.ce - a.ce);
  if (!fora.length) return null;
  return (
    <Gr titulo="Emprestados" qt={fora.length} testID="merc-emprestados">
      {fora.map((p, i) => (
        <Prop key={p.id} p={p} G={G} primeiro={i === 0} txt={<ComCamisa s={p.c}><T v="peq" tam={13} muted>{nomeC(p.c)} · {conta(p.j || 0, "jogo", "jogos")} no campeonato</T></ComCamisa>}>
          {janelaAberta(G) ? <Ferramentas><Bt testID={`merc-volta-${p.id}`} onPress={() => fazer(G => trazerDeVolta(G, p.id))}>Trazer de volta</Bt></Ferramentas> : null}
        </Prop>
      ))}
      <Vaz>Voltam no fim da temporada. Jovens com 15 jogos ou mais no campeonato crescem mais rápido.</Vaz>
    </Gr>
  );
}
/** texto do cartão de grupo (.vaz) */
const Vaz = ({children}: {children: ReactNode}) => <T v="peq" tam={13.5} muted style={estilos.vaz}>{children}</T>;
/** categoria de base: os jovens da temporada, para promover ao elenco ou liberar */
function Base({G}: {G: Jogo}) {
  const xs = G.base || [];
  if (!xs.length) return <Gr titulo="Categoria de base" testID="merc-base"><Vaz>Os próximos jovens chegam na pré-temporada.</Vaz></Gr>;
  return (
    <Gr titulo="Categoria de base" qt={xs.length} testID="merc-base">
      <Vaz>Promova para o elenco (contrato de 3 temporadas, salário de jovem) ou libere. Quem não subir até a próxima pré-temporada vai embora.</Vaz>
      {xs.map((b, k) => {
        const {v, r, joia} = garoto(G, b), i = idadeEm(v, anoBase(G));
        return (
          <Prop key={k} p={v} G={G} primeiro={k === 0} testID={`merc-jovem-${k}`}
            txt={<T v="peq" tam={13} muted>{[`${i} anos`, r ? "renasceu no clube" : "", joia ? "joia da base" : "", (v.hab || []).join("/")].filter(Boolean).join(" · ")}</T>}>
            <Ferramentas>
              <Bt pri tamPri={15} testID={`merc-prom-${k}`} rotulo={`Promover ${v.n}`} onPress={() => fazer(G => promoverBase(G, k))}>Promover</Bt>
              <Bt testID={`merc-libb-${k}`} rotulo={`Liberar ${v.n}`} onPress={() => fazer(G => liberarBase(G, k))}>Liberar</Bt>
            </Ferramentas>
          </Prop>
        );
      })}
    </Gr>
  );
}

const estilos = StyleSheet.create({
  mres: {marginTop: 10, marginHorizontal: 2},
  macoes: {paddingHorizontal: 12, paddingTop: 2, paddingBottom: 12, borderBottomWidth: 1},
  pm: {marginTop: 8, lineHeight: 20},
  nform: {flexDirection: "row", gap: 10, marginTop: 10},
  vaz: {marginHorizontal: 12, marginTop: 2, marginBottom: 8}
});
