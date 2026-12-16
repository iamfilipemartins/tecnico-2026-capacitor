// Botões: o principal (amarelo, com a fonte dos títulos) e o comum
import {Pressable, StyleSheet, Text} from "react-native";
import type {ReactNode} from "react";
import {FIXAS, texto, titulo, useCores} from "../tema";

interface Props {
  children: ReactNode;
  onPress: () => void;
  pri?: boolean;
  disabled?: boolean;
  testID?: string;
  flex?: number;
}
export function Botao({children, onPress, pri, disabled, testID, flex}: Props) {
  const c = useCores();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{disabled: !!disabled}} disabled={disabled} onPress={onPress}
      style={({pressed}) => [estilos.base, pri ? estilos.pri : {backgroundColor: c.bg, borderColor: c.line}, flex != null && {flex},
        disabled && estilos.desligado, pressed && !disabled && {transform: [{translateY: pri ? 2 : 1}]}]}>
      <Text style={[pri ? estilos.txtPri : [estilos.txt, {color: c.ink}]]} numberOfLines={2}>{children}</Text>
    </Pressable>
  );
}
const estilos = StyleSheet.create({
  base: {minHeight: 52, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center"},
  pri: {backgroundColor: FIXAS.acc, borderColor: FIXAS.accb, shadowColor: FIXAS.accb, shadowOffset: {width: 0, height: 3}, shadowOpacity: 1, shadowRadius: 0, elevation: 3},
  desligado: {opacity: 0.55, elevation: 0, shadowOpacity: 0},
  txt: {fontFamily: texto(600), fontSize: 16},
  txtPri: {fontFamily: titulo(800), fontSize: 19, letterSpacing: 0.2, color: FIXAS.accTxt, textAlign: "center"}
});
