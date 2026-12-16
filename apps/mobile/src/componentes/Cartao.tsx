// Súmula: o cartão branco (escuro no modo escuro) sobre a grama; o texto dentro dele volta à tinta
import type {ReactNode} from "react";
import {StyleSheet, View, type StyleProp, type ViewStyle} from "react-native";
import {SOMBRA, SuperficieCtx, useCores} from "../tema";
import {T} from "./T";

interface Props {
  children?: ReactNode;
  /** título dentro do cartão (h3) */
  titulo?: string;
  /** sem o espaço interno (listas que vão de ponta a ponta) */
  justo?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}
export function Cartao({children, titulo, justo, style, testID}: Props) {
  const c = useCores();
  return (
    <SuperficieCtx.Provider value="sumula">
      <View testID={testID} style={[estilos.cartao, SOMBRA, {backgroundColor: c.bg}, justo && estilos.justo, style]}>
        {titulo ? <T v="h3" style={[estilos.titulo, justo && estilos.tituloJusto]}>{titulo}</T> : null}
        {children}
      </View>
    </SuperficieCtx.Provider>
  );
}
/** volta à grama dentro de uma súmula (raro: o miolo verde de um campinho, por exemplo) */
export function NaGrama({children}: {children: ReactNode}) { return <SuperficieCtx.Provider value="grama">{children}</SuperficieCtx.Provider>; }
const estilos = StyleSheet.create({
  cartao: {borderRadius: 18, padding: 16},
  justo: {paddingHorizontal: 0, paddingVertical: 4},
  titulo: {marginBottom: 8},
  tituloJusto: {paddingHorizontal: 14, paddingTop: 10}
});
