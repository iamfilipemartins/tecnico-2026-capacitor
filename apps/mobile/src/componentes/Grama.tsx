// O gramado em faixas atrás do conteúdo (campo1 e campo2, 150 de altura cada), como o fundo da versão web
import {useState, type ReactNode} from "react";
import {StyleSheet, View, type StyleProp, type ViewStyle} from "react-native";
import {useCores} from "../tema";

const FAIXA = 150;
export function Grama({children, style}: {children: ReactNode; style?: StyleProp<ViewStyle>}) {
  const c = useCores(), [h, setH] = useState(1200);
  return (
    <View style={[{backgroundColor: c.campo1, flexGrow: 1}, style]} onLayout={e => setH(e.nativeEvent.layout.height)}>
      <View style={estilos.faixas} pointerEvents="none" accessible={false}>
        {Array.from({length: Math.ceil(h / (2 * FAIXA))}, (_, i) => <View key={i} style={{height: FAIXA, marginTop: FAIXA, backgroundColor: c.campo2}} />)}
      </View>
      {children}
    </View>
  );
}
const estilos = StyleSheet.create({faixas: {position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden"}});
