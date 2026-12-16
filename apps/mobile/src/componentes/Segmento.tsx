// Seletor em pílulas (Série A / Série B / Copa; abas internas do Mercado). Versão web: .seg
import {Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {texto, useCores, useTinta} from "../tema";

export interface OpcaoSeg<V extends string> { v: V; rot: string; testID?: string }
interface Props<V extends string> {
  opcoes: OpcaoSeg<V>[];
  valor: V;
  aoMudar: (v: V) => void;
  /** rótulo do grupo para leitores de tela */
  rotulo?: string;
  /** largura mínima de cada opção (100 na versão web) */
  min?: number;
}
export function Segmento<V extends string>({opcoes, valor, aoMudar, rotulo, min = 100}: Props<V>) {
  const c = useCores(), t = useTinta(), grama = t.superficie === "grama";
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{flexGrow: 0}} style={{flexGrow: 0}}>
      <View accessibilityRole="tablist" accessibilityLabel={rotulo} style={[estilos.seg, {backgroundColor: grama ? "rgba(0,0,0,.24)" : c.panel}]}>
        {opcoes.map(o => {
          const sel = o.v === valor;
          return (
            <Pressable key={o.v} testID={o.testID} accessibilityRole="tab" aria-selected={sel} onPress={() => aoMudar(o.v)} hitSlop={{top: 3, bottom: 3}}
              style={[estilos.op, {minWidth: min}, sel && {backgroundColor: grama ? "#fff" : c.pitch}]}>
              <Text style={[estilos.txt, {color: sel ? (grama ? "#14532d" : "#fff") : t.ink}]} numberOfLines={1}>{o.rot}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
const estilos = StyleSheet.create({
  seg: {flexDirection: "row", gap: 2, padding: 3, borderRadius: 999},
  op: {minHeight: 40, paddingHorizontal: 14, borderRadius: 999, alignItems: "center", justifyContent: "center"},
  txt: {fontFamily: texto(600), fontSize: 16}
});
