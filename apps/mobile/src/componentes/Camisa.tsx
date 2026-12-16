// A camisa do clube nas cores dele (o mesmo desenho da versão web, apps/web/src/ui/base.js)
import Svg, {Path} from "react-native-svg";
import {CLUBES} from "@jogo/motor/data/base";
import type {Sigla} from "@jogo/motor/tipos";

const CAM = "M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z";

export function Camisa({s, tam = 28}: {s: Sigla; tam?: number}) {
  const c = CLUBES[s] || {c1: "#9aa3ad", c2: "#6b737c"};
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24" accessible={false}>
      <Path d={CAM} fill={c.c1} />
      <Path d="M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z" fill={c.c2} />
      <Path d="M8.6 2.5Q12 4.7 15.4 2.5" fill="none" stroke={c.c2} strokeWidth={1.6} />
      <Path d={CAM} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={0.9} />
    </Svg>
  );
}
