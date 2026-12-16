// Aviso amarelo (novidades, erros de proposta, recados do jogo)
import type {ReactNode} from "react";
import {StyleSheet, View, type StyleProp, type ViewStyle} from "react-native";
import {SOMBRA, SuperficieCtx, useCores} from "../tema";
import {T} from "./T";

export function Aviso({children, style, testID}: {children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string}) {
  const c = useCores();
  return (
    <SuperficieCtx.Provider value="sumula">
      <View testID={testID} accessibilityRole="alert" style={[estilos.aviso, SOMBRA, {backgroundColor: c.aviso}, style]}>
        {typeof children === "string" ? <T v="peq" tam={15}>{children}</T> : children}
      </View>
    </SuperficieCtx.Provider>
  );
}
const estilos = StyleSheet.create({aviso: {borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14}});
