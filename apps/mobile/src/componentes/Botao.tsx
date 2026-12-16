// Botões de apertar (borda de baixo mais escura, afundam no toque): o principal (amarelo, com a fonte dos títulos) e o
// comum (branco, ou escuro no modo escuro). Versão web: .pri e button em 07-jogo.css
import {Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle} from "react-native";
import type {ReactNode} from "react";
import {FIXAS, SuperficieCtx, texto, titulo, useCores} from "../tema";

interface Props {
  children: ReactNode;
  onPress: () => void;
  /** a ação principal (amarelo) */
  pri?: boolean;
  /** menor (44 de altura, texto 15) */
  peq?: boolean;
  /** texto em vermelho (dispensar, apagar) */
  perigo?: boolean;
  disabled?: boolean;
  /** botão de alternar ligado (aria-pressed) */
  ligado?: boolean;
  /** botão que abre e fecha um bloco (aria-expanded) */
  expandido?: boolean;
  testID?: string;
  /** rótulo para leitores de tela (botões só com ícone) */
  rotulo?: string;
  flex?: number;
  style?: StyleProp<ViewStyle>;
}
// aria-pressed só existe na web; no celular o botão ligado é lido como "selecionado"
const LIGADO = Platform.OS === "web" ? "aria-pressed" : "aria-selected";
export function Botao({children, onPress, pri, peq, perigo, disabled, ligado, expandido, testID, rotulo, flex, style}: Props) {
  const c = useCores(), borda = pri ? FIXAS.accb : c.aresta;
  const cor = pri ? FIXAS.accTxt : perigo ? c.loss : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={rotulo}
      aria-disabled={!!disabled} {...{[LIGADO]: ligado}} aria-expanded={expandido} disabled={disabled} onPress={onPress}
      style={({pressed}) => [estilos.base, peq && estilos.peq, {backgroundColor: pri ? FIXAS.acc : ligado ? c.sel : c.bg, borderColor: ligado ? c.pitch : borda, shadowColor: borda},
        flex != null && {flex}, disabled ? estilos.desligado : pressed ? estilos.apertado : estilos.solto, style]}>
      <SuperficieCtx.Provider value="sumula">
        {typeof children === "string" || typeof children === "number"
          ? <Text style={[pri ? estilos.txtPri : estilos.txt, peq && !pri && estilos.txtPeq, {color: cor}]} numberOfLines={2} maxFontSizeMultiplier={1.3}>{children}</Text>
          : <View style={estilos.dentro}>{children}</View>}
      </SuperficieCtx.Provider>
    </Pressable>
  );
}
const estilos = StyleSheet.create({
  base: {minHeight: 52, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center",
    shadowOffset: {width: 0, height: 3}, shadowOpacity: 1, shadowRadius: 0},
  peq: {minHeight: 44, paddingHorizontal: 12, borderRadius: 10},
  solto: {elevation: 3},
  apertado: {transform: [{translateY: 2}], shadowOffset: {width: 0, height: 1}, elevation: 1},
  desligado: {opacity: 0.55, elevation: 0, shadowOpacity: 0},
  dentro: {flexDirection: "row", alignItems: "center", gap: 8},
  txt: {fontFamily: texto(600), fontSize: 16, textAlign: "center"},
  txtPeq: {fontSize: 15},
  txtPri: {fontFamily: titulo(800), fontSize: 19, letterSpacing: 0.2, textAlign: "center"}
});
