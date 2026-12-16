// Tela inteira: o gramado de fundo e a faixa da barra de status no verde escuro (o app desenha de ponta a ponta)
import type {ReactNode} from "react";
import {View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useCores} from "../tema";

export function Tela({children}: {children: ReactNode}) {
  const c = useCores(), topo = useSafeAreaInsets().top;
  return (
    <View style={{flex: 1, backgroundColor: c.campo1}}>
      <View style={{height: topo, backgroundColor: c.campoEsc}} />
      {children}
    </View>
  );
}
