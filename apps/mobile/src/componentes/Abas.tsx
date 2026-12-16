// Barra de abas com ícone, num placar escuro de grama (versão web: .tabs em 07-jogo.css; ícones de index.html)
import {Pressable, StyleSheet, Text, useWindowDimensions, View} from "react-native";
import Svg, {Circle, Path, Rect} from "react-native-svg";
import type {Aba} from "../ui";
import {FIXAS, texto, useCores} from "../tema";
import {useLadoSeguro} from "./largura";

const NOMES: Record<Aba, string> = {jogo: "Jogo", esc: "Escalação", cal: "Calendário", merc: "Mercado", tab: "Tabela", car: "Carreira"};
function Icone({aba, cor, sel}: {aba: Aba; cor: string; sel: boolean}) {
  const p = {stroke: cor, strokeWidth: sel ? 2.1 : 1.7, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const};
  return (
    <Svg width={23} height={23} viewBox="0 0 24 24">
      {aba === "jogo" ? <><Circle cx={12} cy={12} r={9} {...p} /><Path d="M12 7.6l3.7 2.7-1.4 4.4H9.7l-1.4-4.4ZM12 7.6V3.2M15.7 10.3l4.1-1.3M14.3 14.7l2.5 3.6M9.7 14.7l-2.5 3.6M8.3 10.3 4.2 9" {...p} /></>
        : aba === "esc" ? <Path d="M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z" {...p} />
        : aba === "cal" ? <><Rect x={3.5} y={5} width={17} height={15.5} rx={2} {...p} /><Path d="M3.5 9.5h17M8 3v4M16 3v4M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2" {...p} /></>
        : aba === "merc" ? <Path d="M4 8.5h15.5M15.5 4.5l4 4-4 4M20 15.5H4.5M8.5 11.5l-4 4 4 4" {...p} />
        : aba === "tab" ? <><Path d="M9 6h11M9 12h11M9 18h11" {...p} /><Path d="M4 5.5h1.5V8M4 11h2.2l-2.2 3h2.2M4 16.5h2.2l-1 1.2a1.1 1.1 0 1 1-1.2 1.6" {...p} /></>
        : <><Path d="M7.5 3.5h9v5.5a4.5 4.5 0 0 1-9 0Z" {...p} /><Path d="M7.5 5.5H4.5a3 3 0 0 0 3 4M16.5 5.5h3a3 3 0 0 1-3 4M12 13.5v4M8 20.5h8" {...p} /></>}
    </Svg>
  );
}
export function Abas({abas, atual, aoMudar, ponto}: {abas: Aba[]; atual: Aba; aoMudar: (a: Aba) => void; ponto?: Partial<Record<Aba, boolean>>}) {
  // em tela larga as abas ficam na coluna de 960 do conteúdo, com o fundo de ponta a ponta (padding-inline de .tabs); com o
  // celular deitado, fora do entalhe
  const c = useCores(), lado = Math.max(useLadoSeguro(), (useWindowDimensions().width - 960) / 2);
  return (
    <View role="navigation"><View accessibilityRole="tablist" style={[estilos.barra, {backgroundColor: c.campoEsc, paddingHorizontal: lado}]}>
      {abas.map(a => {
        const sel = a === atual, cor = sel ? "#fff" : FIXAS.giz2, tem = !!ponto?.[a];
        return (
          <Pressable key={a} testID={`aba-${a}`} accessibilityRole="tab" aria-selected={sel} accessibilityLabel={NOMES[a] + (tem ? ", novidades" : "")}
            onPress={() => aoMudar(a)} style={({pressed}) => [estilos.aba, {borderBottomColor: sel ? FIXAS.acc : "transparent"}, pressed && {backgroundColor: "rgba(255,255,255,.07)"}]}>
            <Icone aba={a} cor={cor} sel={sel} />
            <View>
              <Text style={[estilos.txt, {color: cor}]} numberOfLines={1} maxFontSizeMultiplier={1.15}>{NOMES[a]}</Text>
              {tem ? <View style={[estilos.ponto, {borderColor: c.campo1}]} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View></View>
  );
}
const estilos = StyleSheet.create({
  barra: {flexDirection: "row", shadowColor: "#000", shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.18, shadowRadius: 0, elevation: 3},
  aba: {flex: 1, minHeight: 58, alignItems: "center", justifyContent: "center", gap: 2, paddingTop: 4, paddingBottom: 2, paddingHorizontal: 2, borderBottomWidth: 3},
  txt: {fontFamily: texto(600), fontSize: 13, lineHeight: 15},
  ponto: {position: "absolute", top: -1, right: -11, width: 10, height: 10, borderRadius: 5, backgroundColor: FIXAS.acc, borderWidth: 2}
});
