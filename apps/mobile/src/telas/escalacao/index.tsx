// Aba Escalação: a prévia do próximo jogo, a prancheta (formação, estratégia, cobradores, capitão, ordem nos pênaltis,
// o time no campo, Escalar melhores e a escalação automática) e o elenco por setor, onde se escolhem os titulares.
// Versão web: pEsc em painel.js; as ações em acoes.js (data-id, #auto, #autoTog, #form, #est, #capSel, #cobPen/#cobFal,
// ord0..4)
import {useEffect, type ReactNode} from "react";
import {StyleSheet, View, type StyleProp, type ViewStyle} from "react-native";
import {FORM, elenco, escalarAuto} from "@jogo/motor/engine/nucleo";
import {EST, estDe} from "@jogo/motor/engine/estrategia";
import {proximoJogo} from "@jogo/motor/engine/temporada";
import {temHab} from "@jogo/motor/data/base";
import {alternarAutoEscalacao, alternarEscalado, escalarAutomatico, escolherCapitao, escolherCobrador, mudarEstrategia, mudarFormacao, ordemPenaltis} from "@jogo/motor/comandos";
import {nomeCurto} from "@jogo/motor/consultas";
import type {Estrategia, Id, Jogo} from "@jogo/motor/tipos";
import {agir, useJogo} from "../../jogo";
import {UI, mudarUi} from "../../ui";
import {Botao, Cartao, Detalhes, Seletor, T, type Opcao} from "../../componentes";
import {useCores} from "../../tema";
import {Previa} from "./Previa";
import {Campinho} from "./Campinho";
import {Elenco} from "./Elenco";
import {DESC_EST, batedores, situacaoEsc, titulares} from "./logica";

/** rótulo em cima e o seletor embaixo (o .par da versão web) */
function Par({rot, children, style}: {rot: string; children: ReactNode; style?: StyleProp<ViewStyle>}) {
  return <View style={[estilos.par, style]}><T tam={13.5} peso={600} muted aria-hidden>{rot}</T>{children}</View>;
}
/** o valor escolhido, se ainda é uma das opções (senão, como no <select>, vale a primeira: Auto) */
const valido = (id: Id | null | undefined, ids: Id[]): Id | null => id != null && ids.includes(id) ? id : null;

/** pênaltis, faltas e capitão; embaixo, a ordem na disputa de pênaltis. Versão web: cobradoresHTML em resumos.js */
function Cobradores({G}: {G: Jogo}) {
  const ids = batedores(G), auto = ids[0] != null ? nomeCurto(G.P[ids[0]].n) : "", {xi, capAuto} = titulares(G), ord = G.cob?.ord || [];
  const nome = (x: Id) => nomeCurto(G.P[x].n);
  const cob = (tipo: "pen" | "fal", rot: string, testID: string) => (
    <Par rot={rot}>
      <Seletor<Id | null> testID={testID} rotulo={rot} valor={valido(G.cob?.[tipo], ids)} aoMudar={v => agir(G => escolherCobrador(G, tipo, v))}
        opcoes={[{v: null, rot: `Auto${auto ? ` · ${auto}` : ""}`}, ...ids.map(x => ({v: x, rot: nome(x) + (temHab(G.P[x], "Fin") ? " · Fin" : "")}))]} />
    </Par>
  );
  const doXI: Opcao<Id | null>[] = xi.map(x => ({v: x, rot: nome(x)}));
  const ordem = (i: number) => (
    <Par key={i} rot={`${i + 1}º`} style={estilos.parOrd}>
      <Seletor<Id | null> peq testID={`esc-ord${i}`} rotulo={`${i + 1}º na disputa de pênaltis`} valor={valido(ord[i], xi)} aoMudar={v => agir(G => ordemPenaltis(G, i, v))}
        opcoes={[{v: null, rot: "Auto"}, ...doXI]} />
    </Par>
  );
  return (
    <>
      <View style={[estilos.duas, estilos.cob]}>
        {cob("pen", "Pênaltis", "esc-cobpen")}
        {cob("fal", "Faltas", "esc-cobfal")}
        <Par rot="Capitão">
          <Seletor<Id | null> testID="esc-cap" rotulo="Capitão" valor={valido(G.cap, xi)} aoMudar={v => agir(G => escolherCapitao(G, v))}
            opcoes={[{v: null, rot: `Auto${capAuto != null ? ` · ${nome(capAuto)}` : ""}`}, ...doXI]} />
        </Par>
        <View style={estilos.par} />
      </View>
      <Detalhes resumo="Ordem na disputa de pênaltis" testID="esc-ordpen">
        <View style={estilos.ord}>
          <View style={estilos.ordLinha}>{[0, 1, 2].map(ordem)}</View>
          <View style={estilos.ordLinha}>{[3, 4].map(ordem)}<View style={estilos.parOrd} /></View>
        </View>
        <T tam={13} muted style={{marginTop: 6}}>Quem não estiver em campo é pulado; depois dos escolhidos, batem os melhores finalizadores.</T>
      </Detalhes>
    </>
  );
}

export function TelaEscalacao() {
  const G = useJogo(), c = useCores();
  // o recado da escalação (ex.: faltou goleiro) aparece uma vez, no lugar da contagem
  useEffect(() => { UI.avisoEsc = ""; });
  if (!G) return <View />;
  // com a escalação automática, o time é refeito a cada desenho (os melhores disponíveis), como na versão web
  if (G.autoEsc !== false) G.esc = escalarAuto(G, G.clube, G.form);
  const px = proximoJogo(G), auto = G.autoEsc !== false, est = estDe(G), sit = situacaoEsc(G);
  const tocar = (id: Id) => {
    let aviso = null as string | null;
    agir(G => { aviso = alternarEscalado(G, id); });
    if (aviso) { const a = aviso; mudarUi(u => { u.avisoEsc = a; }); }
  };
  return (
    <View>
      {px ? <Previa G={G} px={px} /> : null}
      {/* a prancheta fica a 26 do que vem antes (prévia ou aviso); sozinha no alto, à mesma distância das abas da versão web */}
      <Cartao style={[estilos.tatica, !px && !G.aviso && {marginTop: 14}]} testID="esc-tatica">
        <View style={estilos.duas}>
          <Par rot="Formação">
            <Seletor<string> testID="esc-form" rotulo="Formação" valor={G.form} aoMudar={f => agir(G => mudarFormacao(G, f))}
              opcoes={Object.keys(FORM).map(f => ({v: f, rot: f}))} />
          </Par>
          <Par rot="Estratégia">
            <Seletor<Estrategia> testID="esc-est" rotulo="Estratégia" valor={est} aoMudar={e => agir(G => mudarEstrategia(G, e))}
              opcoes={(Object.keys(EST) as Estrategia[]).map(k => ({v: k, rot: EST[k].n}))} />
          </Par>
        </View>
        <T tam={14} muted style={estilos.estdesc}>{DESC_EST[est]}</T>
        <Cobradores G={G} />
        <Campinho G={G} ids={G.esc} />
        <T tam={16} peso={700} cor={sit.ok ? undefined : c.loss} style={estilos.st} accessibilityRole="text" accessibilityLiveRegion="polite" testID="esc-status">
          {UI.avisoEsc || sit.txt}
        </T>
        <View style={estilos.duas}>
          <Botao peq flex={1} testID="esc-auto" onPress={() => agir(escalarAutomatico)}>Escalar melhores</Botao>
          <Botao peq flex={1} testID="esc-autotog" ligado={auto} onPress={() => agir(alternarAutoEscalacao)}>{`Automática: ${auto ? "ligada" : "desligada"}`}</Botao>
        </View>
        <T tam={13.5} muted style={estilos.nota}>
          {auto ? "A escalação automática escolhe os melhores disponíveis antes de cada rodada (fora suspensos e lesionados). Toque num jogador para assumir o controle."
            : "Você escala manualmente: suspensos e lesionados ficam de fora sozinhos."}
        </T>
      </Cartao>
      <Elenco G={G} el={elenco(G, G.clube)} aoTocar={tocar} />
    </View>
  );
}
const estilos = StyleSheet.create({
  tatica: {marginTop: 26, paddingTop: 14, paddingHorizontal: 12, paddingBottom: 12},
  duas: {flexDirection: "row", flexWrap: "wrap", gap: 10},
  par: {flexBasis: 0, flexGrow: 1, minWidth: "40%", gap: 4},
  parOrd: {flex: 1, minWidth: 0},
  estdesc: {marginTop: 8, marginHorizontal: 2, marginBottom: 12, lineHeight: 20},
  cob: {marginTop: 4, marginBottom: 8},
  ord: {gap: 8, marginTop: 8},
  ordLinha: {flexDirection: "row", gap: 8},
  st: {marginTop: 12, marginBottom: 10},
  nota: {marginTop: 6, marginHorizontal: 2, lineHeight: 20}
});
