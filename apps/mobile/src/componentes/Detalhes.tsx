// Bloco que abre e fecha (o <details> da versão web): o resumo com a seta e o conteúdo
import {useState, type ReactNode} from "react";
import {Pressable, StyleSheet, View} from "react-native";
import Svg, {Path} from "react-native-svg";
import {useTinta} from "../tema";
import {T} from "./T";

interface Props {
  resumo: string;
  children: ReactNode;
  /** começa aberto (ou controlado com aberto + aoMudar) */
  inicial?: boolean;
  aberto?: boolean;
  aoMudar?: (aberto: boolean) => void;
  testID?: string;
  /** resumo discreto, em cinza (details.mini da versão web) */
  mini?: boolean;
}
export function Detalhes({resumo, children, inicial, aberto, aoMudar, testID, mini}: Props) {
  const [proprio, setProprio] = useState(!!inicial), t = useTinta(), on = aberto ?? proprio;
  const mudar = () => { const n = !on; if (aberto == null) setProprio(n); aoMudar?.(n); };
  return (
    <View>
      <Pressable testID={testID} accessibilityRole="button" aria-expanded={on} onPress={mudar} style={estilos.resumo}>
        <T v={mini ? "peq" : "corpo"} tam={mini ? 15 : undefined} peso={mini ? 600 : 700} muted={mini} style={{flex: 1}}>{resumo}</T>
        <Svg width={14} height={14} viewBox="0 0 14 14" style={{transform: [{rotate: on ? "180deg" : "0deg"}]}}>
          <Path d="M3 5l4 4 4-4" stroke={mini ? t.muted : t.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {on ? children : null}
    </View>
  );
}
const estilos = StyleSheet.create({resumo: {minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10}});
