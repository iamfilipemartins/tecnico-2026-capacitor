// Eventos do jogo no fim da rodada: tudo o que o narrador comentou no seu jogo (j.narr, gravado pelo jogo ao vivo), em
// ordem, num bloco que abre e fecha. Cada linha é o cartão do narrador: minuto, clube, título, ícone e texto, na cor do
// clube (o gol, todo pintado). Versão web: eventosNarrados e narraHTML em narrador.js, .nlog/.narra em 07-jogo.css
import {useState} from "react";
import {Animated, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle} from "react-native";
import {txt as tintaSobre} from "@jogo/motor/texto";
import {corNarrada} from "@jogo/motor/consultas";
import type {Narracao, Sigla} from "@jogo/motor/tipos";
import {SOMBRA, SuperficieCtx, texto, useCores} from "../../tema";
import {Cartaozinho} from "./Marcas";
import {desEsc} from "./logica";

/** um comentário do narrador (o mesmo cartão do jogo ao vivo, sem a sombra e o raio). No jogo ao vivo: style faz o cartão e
 * entra (0 a 1) anima a chegada do texto */
// h e a: a partida, para o card sair na cor da camisa do time naquele jogo (corNarrada)
export function LinhaNarra({n, style, entra, h, a}: {n: Narracao; style?: StyleProp<ViewStyle>; entra?: Animated.Value; h?: Sigla; a?: Sigla}) {
  const c = useCores(), [min, cls, ic, c0, kick, tit, tx] = n, gol = cls === "gol", c1 = corNarrada(c0, kick, h, a);
  // o texto chega de cima, aparecendo (no gol, até a opacidade dele)
  const chega = (k: number) => entra ? {opacity: k === 1 ? entra : Animated.multiply(entra, k), transform: [{translateY: entra.interpolate({inputRange: [0, 1], outputRange: [-6, 0]})}]} : null;
  const tc = c1 || c.pitch, tt = c1 ? tintaSobre(c1) : "#fff", tinta = gol ? tt : c.ink, cinza = gol ? tt : c.muted;
  const icone = /cartao am/.test(ic) ? <Cartaozinho cor="am" larg={12} alt={16} /> : /cartao vm/.test(ic) ? <Cartaozinho cor="vm" larg={12} alt={16} />
    : <Text style={[estilos.ic, {color: tinta}]}>{ic}</Text>;
  return (
    <View accessible accessibilityLabel={`${min} ${kick ? kick + ": " : ""}${desEsc(tit)}. ${desEsc(tx)}`}
      style={[estilos.narra, {borderTopColor: c.line, backgroundColor: gol ? tc : c.bg}, style]}>
      <View style={[estilos.faixa, {backgroundColor: gol ? tt : tc}, gol && {opacity: 0.35}]} />
      {kick ? <View style={estilos.lin}><View style={estilos.col} /><Animated.Text style={[estilos.kk, {color: cinza}, gol && {opacity: 0.92}, chega(gol ? 0.92 : 1)]}>{kick}</Animated.Text></View> : null}
      <View style={[estilos.lin, {alignItems: "center"}]}>
        <View style={estilos.col}><View style={[estilos.mn, {backgroundColor: gol ? tt : "#0f3b25"}]}><Text style={[estilos.mnTxt, {color: gol ? tc : "#fff"}]}>{min}</Text></View></View>
        <Animated.Text style={[estilos.tit, {color: tinta}, gol && estilos.titGol, chega(1)]}>{desEsc(tit)}</Animated.Text>
      </View>
      <View style={estilos.lin}>
        <View style={[estilos.col, estilos.icBox]}>{icone}</View>
        <Animated.Text style={[estilos.tx, {color: cinza}, gol && {opacity: 0.92}, chega(gol ? 0.92 : 1)]}>{desEsc(tx)}</Animated.Text>
      </View>
    </View>
  );
}

export function Narrados({narr, h, a}: {narr: Narracao[]; h?: Sigla; a?: Sigla}) {
  const c = useCores(), [aberto, setAberto] = useState(false);
  if (!narr.length) return null;
  return (
    <SuperficieCtx.Provider value="sumula">
      <View style={[estilos.nlog, SOMBRA, {backgroundColor: c.bg}]}>
        <Pressable testID="eventos-jogo" accessibilityRole="button" aria-expanded={aberto} accessibilityLabel={`Eventos do jogo, ${narr.length}`}
          onPress={() => setAberto(!aberto)} style={estilos.resumo}>
          <Text style={[estilos.resumoTxt, {color: c.ink}]}>Eventos do jogo</Text>
          <Text style={[estilos.qtd, {color: c.muted, backgroundColor: c.panel}]}>{narr.length}</Text>
          <View style={[estilos.seta, {borderColor: c.muted, transform: [{translateY: aberto ? 3 : -3}, {rotate: aberto ? "-135deg" : "45deg"}]}]} />
        </Pressable>
        {aberto ? narr.map((n, i) => <LinhaNarra key={i} n={n} h={h} a={a} />) : null}
      </View>
    </SuperficieCtx.Provider>
  );
}
const estilos = StyleSheet.create({
  nlog: {borderRadius: 18, marginTop: 12, overflow: "hidden"},
  resumo: {flexDirection: "row", alignItems: "center", gap: 10, minHeight: 54, paddingVertical: 12, paddingLeft: 16, paddingRight: 18},
  resumoTxt: {fontFamily: texto(700), fontSize: 17},
  qtd: {fontFamily: texto(700), fontSize: 13, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 9, overflow: "hidden"},
  seta: {marginLeft: "auto", width: 9, height: 9, borderRightWidth: 2.5, borderBottomWidth: 2.5},
  narra: {borderTopWidth: 1, paddingTop: 10, paddingRight: 14, paddingBottom: 12, paddingLeft: 8},
  faixa: {position: "absolute", top: 0, bottom: 0, left: 0, width: 6},
  lin: {flexDirection: "row", gap: 10},
  col: {width: 38, alignItems: "center"},
  kk: {flex: 1, fontFamily: texto(600), fontSize: 12, lineHeight: 16},
  mn: {minWidth: 30, borderRadius: 8, paddingVertical: 2, paddingHorizontal: 5},
  mnTxt: {fontFamily: texto(700), fontSize: 12, lineHeight: 16, textAlign: "center", fontVariant: ["tabular-nums"]},
  tit: {flex: 1, fontFamily: texto(700), fontSize: 16, lineHeight: 21},
  titGol: {fontSize: 18, lineHeight: 23},
  icBox: {height: 19, marginTop: 4, justifyContent: "center"},
  ic: {fontSize: 16, lineHeight: 19},
  tx: {flex: 1, marginTop: 4, fontFamily: texto(400), fontSize: 14, lineHeight: 19}
});
