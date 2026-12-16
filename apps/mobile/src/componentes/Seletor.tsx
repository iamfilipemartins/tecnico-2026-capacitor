// Seletor (o <select> da versão web): mostra a opção escolhida; o toque abre a lista numa folha por cima da tela
import {useState} from "react";
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import Svg, {Path} from "react-native-svg";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {SOMBRA, SuperficieCtx, texto, titulo, useCores} from "../tema";

export interface Opcao<V> {
  v: V;
  rot: string;
  /** texto menor embaixo do rótulo, na lista */
  desc?: string;
  /** título do grupo (optgroup): começa um grupo novo quando muda */
  grupo?: string;
  desligada?: boolean;
}
interface Props<V> {
  /** o que se escolhe (título da folha e rótulo para leitores de tela) */
  rotulo: string;
  valor: V;
  opcoes: Opcao<V>[];
  aoMudar: (v: V) => void;
  /** texto quando o valor não está nas opções */
  vazio?: string;
  testID?: string;
  disabled?: boolean;
  /** menor (texto 13.5, altura 40): para colunas apertadas */
  peq?: boolean;
}
export function Seletor<V extends string | number | null>({rotulo, valor, opcoes, aoMudar, vazio = "—", testID, disabled, peq}: Props<V>) {
  const c = useCores(), [aberto, setAberto] = useState(false), baixo = useSafeAreaInsets().bottom;
  const atual = opcoes.find(o => o.v === valor);
  return (
    <>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${rotulo}: ${atual?.rot ?? vazio}`} aria-disabled={!!disabled}
        disabled={disabled} onPress={() => setAberto(true)} hitSlop={peq ? 2 : undefined} style={[estilos.campo, peq && estilos.campoPeq, {backgroundColor: c.bg, borderColor: c.line}, disabled && {opacity: 0.55}]}>
        <Text style={[estilos.txt, peq && estilos.txtPeq, {color: c.ink}]} numberOfLines={1}>{atual?.rot ?? vazio}</Text>
        <Svg width={12} height={12} viewBox="0 0 12 12"><Path d="M2 4l4 4 4-4" stroke={c.muted} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)} statusBarTranslucent navigationBarTranslucent aria-label={rotulo}>
        <Pressable style={estilos.fundo} onPress={() => setAberto(false)} accessibilityLabel="Fechar" accessibilityRole="button" />
        <SuperficieCtx.Provider value="sumula">
          <View style={[estilos.folha, SOMBRA, {backgroundColor: c.bg, paddingBottom: 10 + baixo}]} accessibilityViewIsModal>
            <Text style={[estilos.tit, {color: c.ink}]} accessibilityRole="header" aria-level={2}>{rotulo}</Text>
            <ScrollView style={{maxHeight: 460}} keyboardShouldPersistTaps="handled" role="radiogroup" aria-label={rotulo}>
              {opcoes.map((o, i) => {
                const sel = o.v === valor, grupo = o.grupo && o.grupo !== opcoes[i - 1]?.grupo ? o.grupo : null;
                return (
                  <View key={i}>
                    {grupo ? <Text style={[estilos.grupo, {color: c.muted}]} accessibilityRole="header" aria-level={3}>{grupo}</Text> : null}
                    <Pressable testID={testID ? `${testID}-op-${i}` : undefined} accessibilityRole="radio" aria-checked={sel} aria-disabled={!!o.desligada}
                      disabled={o.desligada} onPress={() => { setAberto(false); if (!sel) aoMudar(o.v); }}
                      style={({pressed}) => [estilos.op, {borderTopColor: c.line}, sel && {backgroundColor: c.sel}, pressed && {backgroundColor: c.panel}, o.desligada && {opacity: 0.45}]}>
                      <View style={{flex: 1}}>
                        <Text style={[estilos.opTxt, {color: c.ink, fontFamily: texto(sel ? 700 : 500)}]}>{o.rot}</Text>
                        {o.desc ? <Text style={[estilos.desc, {color: c.muted}]}>{o.desc}</Text> : null}
                      </View>
                      {sel ? <Svg width={18} height={18} viewBox="0 0 18 18"><Path d="M3.5 9.5l3.5 3.5 7.5-8" stroke={c.pitch} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg> : null}
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </SuperficieCtx.Provider>
      </Modal>
    </>
  );
}
const estilos = StyleSheet.create({
  campo: {minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8},
  campoPeq: {minHeight: 40, paddingHorizontal: 8, gap: 4},
  txt: {flex: 1, fontFamily: texto(500), fontSize: 16},
  txtPeq: {fontSize: 13.5},
  fundo: {flex: 1, backgroundColor: "rgba(0,0,0,.45)"},
  folha: {position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 16, paddingHorizontal: 8, maxWidth: 640, alignSelf: "center", width: "100%"},
  tit: {fontFamily: titulo(800), fontSize: 22, paddingHorizontal: 10, marginBottom: 8},
  grupo: {fontFamily: texto(700), fontSize: 13, textTransform: "uppercase", letterSpacing: 0.4, paddingHorizontal: 10, paddingTop: 12, paddingBottom: 4},
  op: {minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderRadius: 8},
  opTxt: {fontSize: 16},
  desc: {fontFamily: texto(400), fontSize: 13, marginTop: 1}
});
