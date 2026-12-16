// A camisa do clube nas cores dele (o mesmo desenho da versão web, apps/web/src/ui/base.js), e a de goleiro: amarela,
// vermelha ou verde, a que mais se distingue das cores do time, com mangas e faixa mais escuras e a gola na cor do time
import {memo} from "react";
import Svg, {Path} from "react-native-svg";
import {CLUBES} from "@jogo/motor/data/base";
import {corGoleiro, escurecer} from "@jogo/motor/consultas";
import type {Sigla} from "@jogo/motor/tipos";
import {useCores} from "../tema";

const CAM = "M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z";
const MANGAS = "M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z";

/** contorno: a cor do traço (padrão: --jline da versão web, escuro no claro e claro no escuro). As camisas só redesenham
 * quando o clube, o tamanho ou o contorno mudam (memo) */
export const Camisa = memo(function Camisa({s, tam = 28, contorno}: {s: Sigla; tam?: number; contorno?: string}) {
  const c = CLUBES[s] || {c1: "#9aa3ad", c2: "#6b737c"}, j = useCores().jline, linha = contorno ?? j;
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24" accessible={false}>
      <Path d={CAM} fill={c.c1} />
      <Path d={MANGAS} fill={c.c2} />
      <Path d="M8.6 2.5Q12 4.7 15.4 2.5" fill="none" stroke={c.c2} strokeWidth={1.6} />
      <Path d={CAM} fill="none" stroke={linha} strokeWidth={0.9} />
    </Svg>
  );
});
export const CamisaGoleiro = memo(function CamisaGoleiro({s, tam = 28, contorno}: {s: Sigla; tam?: number; contorno?: string}) {
  const k = corGoleiro(s), e = escurecer(k, 0.72), c = CLUBES[s], j = useCores().jline, linha = contorno ?? j;
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24" accessible={false}>
      <Path d={CAM} fill={k} />
      <Path d={MANGAS} fill={e} />
      <Path d="M6.7 12h10.6v2.2H6.7Z" fill={e} />
      <Path d="M8.6 2.5Q12 4.7 15.4 2.5" fill="none" stroke={c?.c1 ?? "#333"} strokeWidth={1.6} />
      <Path d={CAM} fill="none" stroke={linha} strokeWidth={0.9} />
    </Svg>
  );
});
