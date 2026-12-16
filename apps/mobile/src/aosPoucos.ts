// Listas longas desenhadas aos poucos. Ao abrir a tela, o primeiro desenho leva só as linhas que enchem a altura da
// janela; o resto vem logo depois, num desenho de fundo (startTransition: o React o interrompe se o jogador tocar em
// algo). A aba aparece antes e o que está à vista é o mesmo; as linhas que faltam ficam mais abaixo e chegam em seguida.
// Depois disso a lista é desenhada inteira, como sempre (só a abertura é dividida).
import {startTransition, useEffect, useState} from "react";
import {useWindowDimensions} from "react-native";

/** quantas linhas desenhar: no primeiro desenho, as que cabem na altura da janela (alt: a altura de uma linha, contada
 * por baixo), depois das `antes` primeiras (as que têm de estar lá desde o começo); logo depois, todas (n) */
export function useAosPoucos(n: number, alt: number, antes = 0): number {
  const h = useWindowDimensions().height, [todas, setTodas] = useState(false);
  useEffect(() => { if (!todas) startTransition(() => setTodas(true)); }, [todas]);
  return todas ? n : Math.min(n, antes + Math.ceil(h / alt));
}
/** false no primeiro desenho e true logo depois: para uma parte que fica bem abaixo da primeira tela */
export const useDepois = () => useAosPoucos(1, Infinity) > 0;
