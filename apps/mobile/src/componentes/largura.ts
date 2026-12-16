// Margem lateral do conteúdo, como .wrap da versão web: padding-inline: max(16px, 3vw) (16 no celular, mais no tablet).
// Com o celular deitado, o entalhe e os cantos arredondados ficam dos lados: a margem começa depois da área segura.
import {useWindowDimensions} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";

export function useLado() {
  const w = useWindowDimensions().width, s = useSafeAreaInsets(), lados = Math.max(s.left, s.right);
  return Math.max(16, Math.round(w * 0.03), lados ? lados + 16 : 0);
}
/** a área segura dos lados (celular deitado) */
export const useLadoSeguro = () => { const s = useSafeAreaInsets(); return Math.max(s.left, s.right); };
/** quanto a fonte do sistema aumenta as letras, até max (para colunas de largura fixa que acompanham as letras) */
export const useEscalaLetra = (max = 1.3) => Math.max(1, Math.min(max, useWindowDimensions().fontScale || 1));
