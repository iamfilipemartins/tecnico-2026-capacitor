// Placar do estádio: faixa com o rótulo do jogo, as placas dos dois times nas cores deles (com a estratégia embaixo) e os
// gols no miolo escuro. Sem gols (gh null), mostra "×" (próximo jogo). Versão web: placar() em render.js.
// O que vier em children aparece embaixo, dentro da súmula (chances, agregado...).
import type {ReactNode} from "react";
import {StyleSheet, Text, View, useWindowDimensions} from "react-native";
import {uniformesDoJogo} from "@jogo/motor/consultas";
import {EST} from "@jogo/motor/engine/estrategia";
import {nomeC, txt} from "@jogo/motor/texto";
import type {Estrategia, Sigla} from "@jogo/motor/tipos";
import {FIXAS, SOMBRA, SuperficieCtx, texto, titulo, useCores} from "../tema";

interface Props {
  h: Sigla; a: Sigla;
  /** rótulo do jogo (ex.: "Série A · 5ª rodada") */
  rot: string;
  gh?: number | null; ga?: number | null;
  /** à direita do rótulo; padrão "próximo jogo" ou "final" */
  estado?: string;
  /** estratégias [mandante, visitante] */
  est?: [Estrategia, Estrategia];
  children?: ReactNode;
  testID?: string;
  /** leitura de tela do placar (padrão: o rótulo e os dois times com os gols) e o testID do miolo */
  leitura?: string;
  idMiolo?: string;
}
// o placar tem as colunas fixas dos dois times e dos gols: as letras crescem até 1,3x com a fonte do sistema
const MAX = 1.3;
// a faixa de cada time na cor da camisa com que ele joga a partida (o visitante com a camisa 2, se trocou)
function Placa({s, lado, est, h, a}: {s: Sigla; lado: "h" | "a"; est?: Estrategia; h: Sigla; a: Sigla}) {
  const k = uniformesDoJogo(h, a)[lado], cor = txt(k.cor), dir = lado === "a", w = useWindowDimensions().width;
  const tam = Math.round(Math.min(28, Math.max(18, w * 0.046)));
  return (
    <View style={[estilos.t, {backgroundColor: k.cor, borderBottomColor: k.mangas}, dir && estilos.tDir]}>
      <Text style={[estilos.nome, {color: cor, fontSize: tam, lineHeight: Math.round(tam * 1.05)}, dir && {textAlign: "right"}]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={MAX}>{nomeC(s)}</Text>
      <Text style={[estilos.peq, {color: cor}]} maxFontSizeMultiplier={MAX}>{lado === "h" ? "mandante" : "visitante"}</Text>
      {est ? <Text style={[estilos.peq, estilos.est, {color: cor}]} maxFontSizeMultiplier={MAX}>{EST[est].n}</Text> : null}
    </View>
  );
}
export function Placar({h, a, rot, gh, ga, estado, est, children, testID, leitura: lida, idMiolo}: Props) {
  const c = useCores(), feito = gh != null && ga != null, w = useWindowDimensions().width;
  // gols como clamp(40px, 10vw, 60px) da versão web
  const g = Math.round(Math.min(60, Math.max(40, w * 0.1))), gols = {fontSize: g, lineHeight: Math.round(g * 1.08)};
  const leitura = `${rot}. ${nomeC(h)}${feito ? ` ${gh}` : ""} contra ${nomeC(a)}${feito ? ` ${ga}` : ""}`;
  return (
    <SuperficieCtx.Provider value="sumula">
      <View testID={testID} style={[estilos.placar, SOMBRA, {backgroundColor: c.bg}]}>
        <View testID={idMiolo} accessible accessibilityLabel={lida ?? leitura}>
          <View style={estilos.lbl}>
            <Text style={estilos.lblTxt} numberOfLines={2} maxFontSizeMultiplier={MAX}>{rot}</Text>
            <Text style={estilos.lblTxt} maxFontSizeMultiplier={MAX}>{estado ?? (feito ? "final" : "próximo jogo")}</Text>
          </View>
          <View style={estilos.pl}>
            <Placa s={h} lado="h" est={est?.[0]} h={h} a={a} />
            <View style={estilos.s}>
              {feito ? <><Text style={[estilos.gols, gols]} maxFontSizeMultiplier={MAX}>{gh}</Text><Text style={[estilos.x, {fontSize: g / 2}]} maxFontSizeMultiplier={MAX}>×</Text><Text style={[estilos.gols, gols]} maxFontSizeMultiplier={MAX}>{ga}</Text></> : <Text style={[estilos.x, {fontSize: g / 2}]} maxFontSizeMultiplier={MAX}>×</Text>}
            </View>
            <Placa s={a} lado="a" est={est?.[1]} h={h} a={a} />
          </View>
        </View>
        {children}
      </View>
    </SuperficieCtx.Provider>
  );
}
const estilos = StyleSheet.create({
  placar: {borderRadius: 18, overflow: "hidden"},
  lbl: {backgroundColor: FIXAS.placarRot, paddingVertical: 8, paddingHorizontal: 14, flexDirection: "row", justifyContent: "space-between", gap: 8},
  lblTxt: {color: FIXAS.placarRotTxt, fontFamily: texto(400), fontSize: 14, flexShrink: 1},
  pl: {flexDirection: "row", alignItems: "stretch"},
  t: {flex: 1, paddingVertical: 14, paddingHorizontal: 12, justifyContent: "center", gap: 2, borderBottomWidth: 6},
  tDir: {alignItems: "flex-end"},
  nome: {fontFamily: titulo(800), fontSize: 24, lineHeight: 26},
  peq: {fontFamily: texto(500), fontSize: 13, opacity: 0.85},
  est: {fontFamily: texto(700), opacity: 1, marginTop: 2},
  s: {flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 12, backgroundColor: FIXAS.placarGols, minWidth: 64},
  gols: {fontFamily: titulo(800), fontSize: 46, lineHeight: 50, color: "#fff", fontVariant: ["tabular-nums"]},
  x: {fontFamily: titulo(800), fontSize: 24, color: "rgba(255,255,255,.6)"}
});
