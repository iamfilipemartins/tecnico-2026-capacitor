// Negociações: as respostas da última vez, as propostas enviadas (compras, contratações, renovações e empréstimos), os
// acordos e contrapropostas e as propostas recebidas pelos seus jogadores. Versão web: negHTML em negociacoes.js; .mneg e
// .prop em 07-jogo.css.
import {useState, type ReactNode} from "react";
import {StyleSheet, View} from "react-native";
import {divDe} from "@jogo/motor/engine/temporada";
import {LIVRE, r1, valorDe} from "@jogo/motor/engine/mercado";
import {aceitarContra, confirmarNegocio, quandoResposta, reais, responderOferta, salTxt} from "@jogo/motor/engine/propostas";
import {aoC} from "@jogo/motor/engine/emprestimos";
import {removerNegociacao} from "@jogo/motor/comandos";
import {salCurto} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import type {Jogo, Negociacao, Oferta} from "@jogo/motor/tipos";
import {Seletor, T, comAlfa} from "../../componentes";
import {useCores} from "../../tema";
import {agir} from "../../jogo";
import {fazer, mudarMv} from "./estado";
import {B, Bt, ComCamisa, Ferramentas, Gr, Prop} from "./comuns";
import {fimContrato, negsVisiveis, ofertasOrdem} from "./logica";

type St = Negociacao["st"] | Oferta["st"];
/** o texto da proposta, na cor da situação: fechada (verde), recusada (vermelho), contraproposta e última oferta (tinta) */
function Txt({st, children}: {st: St; children: ReactNode}) {
  const c = useCores();
  return <T v="peq" tam={13} cor={st === "ok" ? c.win : st === "rec" ? c.loss : st === "contra" || st === "ultima" ? c.ink : c.muted} style={{lineHeight: 18}}>{children}</T>;
}
export function Negociacoes({G}: {G: Jogo}) {
  const xs = negsVisiveis(G), os = ofertasOrdem(G), rs = G.resp && G.resp.tk === G.tick ? G.resp.xs : [];
  if (!xs.length && !os.length && !rs.length) return null;
  return (
    <Gr titulo="Negociações" testID="merc-neg">
      {rs.map((t, i) => <T key={i} v="peq" tam={14} style={estilos.resp}>{t}</T>)}
      {xs.map((x, i) => <NegProp key={x.k} G={G} x={x} primeiro={i === 0} />)}
      {os.map(([o, k], i) => <OfertaProp key={`${k}-${o.id}-${o.clube}`} G={G} o={o} k={k} primeiro={!xs.length && i === 0} />)}
    </Gr>
  );
}
/** uma proposta sua: cancelar, confirmar o acordo, aceitar a contraproposta ou fazer outra */
function NegProp({G, x, primeiro}: {G: Jogo; x: Negociacao; primeiro: boolean}) {
  const c = useCores(), p = G.P[x.id], rm = () => agir(G => removerNegociacao(G, x.k));
  if (x.t === "cede" || x.t === "pede") {
    const txt = x.st === "env" ? (x.t === "cede" ? `Oferecido por empréstimo até o fim da temporada. Resposta ${quandoResposta(G)}.` : `Pedido de empréstimo ${aoC(x.c)} até o fim da temporada, com o salário pago por você. Resposta ${quandoResposta(G)}.`) : x.msg || "";
    return (
      <Prop p={p} primeiro={primeiro} testID={`merc-neg-${x.k}`} txt={<Txt st={x.st}>{txt}</Txt>}>
        {x.st === "env" ? <Ferramentas><Bt testID={`merc-rm-${x.k}`} onPress={rm}>Cancelar</Bt></Ferramentas> : null}
      </Prop>
    );
  }
  const cl = x.t === "compra" && x.c !== LIVRE, ct = fimContrato(G, p, x);
  const termos = `${cl ? `${reais(x.v)} + ` : ""}${salTxt(x.sal)}${x.t === "renova" && !x.an ? ", mesmo contrato" : `, até ${ct}`}`;
  const quem = x.t === "renova" ? "Renovação" : cl ? `Proposta ao ${nomeC(x.c)}` : "Proposta (sem clube)";
  let txt: ReactNode, bt: ReactNode = null;
  if (x.st === "env") { txt = `${quem}: ${termos}. Resposta ${quandoResposta(G)}.`; bt = <Bt testID={`merc-rm-${x.k}`} onPress={rm}>Cancelar</Bt>; }
  else if (x.st === "acordo") {
    txt = <><B>{x.msg || "Acordo fechado."}</B> {cl ? `${reais(x.v)} ao ${nomeC(x.c)}, ` : ""}salário de {salTxt(x.sal)}, até {ct}. Confirme para contratar {(x.ate ?? 0) > 1 ? "até a próxima resposta" : "agora: o acordo vence a seguir"}.</>;
    bt = <>
      <Bt pri tamPri={15} testID={`merc-conf-${x.k}`} onPress={() => fazer(G => confirmarNegocio(G, x.k))}>Confirmar contratação</Bt>
      <Bt testID={`merc-rm-${x.k}`} onPress={rm}>Cancelar</Bt>
    </>;
  }
  else if (x.st === "contra") {
    txt = `${x.msg || ""} Sua proposta: ${termos}.`;
    const cv = x.cv ?? x.v, cs = x.cs ?? x.sal, novos = [cv !== x.v && cl ? reais(cv) : "", cs !== x.sal ? `${salCurto(cs)}/mês` : ""].filter(Boolean).join(" + ");
    bt = <>
      <Bt pri tamPri={15} testID={`merc-acc-${x.k}`} onPress={() => fazer(G => aceitarContra(G, x.k))}>{`Aceitar ${novos}`.trim()}</Bt>
      <Bt testID={`merc-nova-${x.k}`} onPress={() => mudarMv(m => {
        m.pre = {id: x.id, v: x.cv, sal: x.cs}; m.sel = x.id; m.conf = null; m.rolar = true;
        if (x.t === "renova") m.aba = "elenco"; else { m.aba = "buscar"; m.nome = p.n; m.fil = "todos"; }
      })}>Nova proposta</Bt>
      <Bt testID={`merc-rm-${x.k}`} onPress={rm}>Desistir</Bt>
    </>;
  }
  else txt = x.msg || "";
  return (
    <Prop p={p} primeiro={primeiro} testID={`merc-neg-${x.k}`} fundo={x.st === "acordo" ? comAlfa(c.win, 0.12) : undefined} txt={<Txt st={x.st}>{txt}</Txt>}>
      {bt ? <Ferramentas>{bt}</Ferramentas> : null}
    </Prop>
  );
}
/** uma proposta recebida por um jogador seu: aceitar, pedir mais (na primeira) ou recusar; empréstimo: emprestar ou recusar */
function OfertaProp({G, o, k, primeiro}: {G: Jogo; o: Oferta; k: number; primeiro: boolean}) {
  const c = useCores(), p = G.P[o.id], v = valorDe(G, p), lst = (G.lst || []).includes(p.id), [pede, setPede] = useState(r1(o.v * 1.1));
  const resp = (a: "aceitar" | "recusar") => fazer(G => responderOferta(G, k, a));
  let txt: ReactNode, bt: ReactNode = null;
  if (o.t === "emp") {
    txt = <ComCamisa s={o.clube}><Txt st={o.st}><B>{nomeC(o.clube)}</B> (Série {divDe(G, o.clube)}) pede o empréstimo até o fim da temporada · {o.tit ? "deve ser titular" : "entraria de vez em quando"} · paga o salário{o.taxa ? <> e <B>{reais(o.taxa)}</B> de taxa</> : null}</Txt></ComCamisa>;
    bt = <><Bt pri tamPri={15} testID={`merc-of-${k}-aceitar`} onPress={() => resp("aceitar")}>Emprestar</Bt><Bt testID={`merc-of-${k}-recusar`} onPress={() => resp("recusar")}>Recusar</Bt></>;
  }
  else if (o.st === "pedi") txt = <Txt st={o.st}>Você pediu {reais(o.pv ?? 0)} ao {nomeC(o.clube)}, que tinha oferecido {reais(o.v)}. Resposta {quandoResposta(G)}.</Txt>;
  else if (o.st === "aceita") {
    txt = <ComCamisa s={o.clube}><Txt st={o.st}><B>{nomeC(o.clube)} aceitou pagar {reais(o.v)}</B>, o que você pediu. Confirme a venda ou cancele (o acordo vale até a próxima resposta).</Txt></ComCamisa>;
    bt = <><Bt pri tamPri={15} testID={`merc-of-${k}-aceitar`} onPress={() => resp("aceitar")}>Confirmar venda</Bt><Bt testID={`merc-of-${k}-recusar`} onPress={() => resp("recusar")}>Cancelar</Bt></>;
  }
  else {
    txt = <ComCamisa s={o.clube}><Txt st={o.st}>{nomeC(o.clube)} {o.st === "ultima" ? "sobe para" : "oferece"} <B>{reais(o.v)}</B>{o.st === "ultima" ? " (última oferta)" : ""} · valor {reais(v)}{lst ? " · está na sua lista de negociáveis" : ""}</Txt></ComCamisa>;
    bt = <>
      <Bt pri tamPri={15} testID={`merc-of-${k}-aceitar`} onPress={() => resp("aceitar")}>Aceitar</Bt>
      {o.st === "nova" ? <>
        <View style={{width: 128}}>
          <Seletor peq rotulo="Quanto pedir" testID={`merc-pm-${k}`} valor={pede} aoMudar={setPede} opcoes={[1.1, 1.2, 1.3, 1.5].map(f => ({v: r1(o.v * f), rot: reais(r1(o.v * f))}))} />
        </View>
        <Bt testID={`merc-pedir-${k}`} onPress={() => fazer(G => responderOferta(G, k, "pedir", pede))}>Pedir</Bt>
      </> : null}
      <Bt testID={`merc-of-${k}-recusar`} onPress={() => resp("recusar")}>Recusar</Bt>
    </>;
  }
  return (
    <Prop p={p} G={G} primeiro={primeiro} testID={`merc-of-${k}`} fundo={o.st === "aceita" ? comAlfa(c.win, 0.12) : undefined} txt={txt}>
      {bt ? <Ferramentas>{bt}</Ferramentas> : null}
    </Prop>
  );
}

const estilos = StyleSheet.create({resp: {marginHorizontal: 12, marginTop: 4, marginBottom: 8, lineHeight: 19}});
