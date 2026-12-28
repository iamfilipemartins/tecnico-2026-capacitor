// A camisa na tela: põe em SVG as formas que vêm do motor (@jogo/motor/camisa), as mesmas da versão web. Ela faz as vezes de escudo do
// clube e, com o número do jogador, aparece de costas
import {memo, useMemo, useState} from "react";
import Svg, {ClipPath, Defs, G, Path} from "react-native-svg";
import {SILHUETA, camisaDeGoleiro, camisaNoJogo, formasDaCamisa, type Camisa as Desenho} from "@jogo/motor/camisa";
import {corGoleiro, uniformesDoJogo} from "@jogo/motor/consultas";
import type {Sigla} from "@jogo/motor/tipos";
import {useCores} from "../tema";

/** a partida em que o time está (h e a): a camisa daquele jogo (uniformesDoJogo; o visitante com a camisa 2, lisa,
 *  quando as camisas 1 se confundem) */
export type Jogo2 = {h: Sigla; a: Sigla};
/** contorno: a cor do traço (padrão: --jline da versão web, escuro no claro e claro no escuro) */
interface NaTela {tam?: number; contorno?: string; numero?: number | null}
// recorte no formato da camisa: um id por camisa (na versão web do app, todos os SVG ficam na mesma página)
let nRecorte = 0;
/** a camisa de um desenho do motor. As camisas só redesenham quando o desenho, o tamanho, o contorno ou o número mudam (memo) */
export const CamisaDe = memo(function CamisaDe({c, tam = 28, contorno, numero}: NaTela & {c: Desenho}) {
  const j = useCores().jline, [id] = useState(() => "rc" + (++nRecorte)), detalhes = tam >= 36, formas = useMemo(() => formasDaCamisa(c, {numero, detalhes}), [c, numero, detalhes]);
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24" accessible={false}>
      <Defs>
        <ClipPath id={id}><Path d={SILHUETA} /></ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        {formas.map((f, i) => f.traco ? <Path key={i} d={f.d} fill="none" stroke={f.cor} strokeWidth={f.traco} strokeLinejoin="round" /> : <Path key={i} d={f.d} fill={f.cor} />)}
      </G>
      <Path d={SILHUETA} fill="none" stroke={contorno ?? j} strokeWidth={0.9} strokeLinejoin="round" />
    </Svg>
  );
});
export const Camisa = ({s, h, a, ...r}: NaTela & {s: Sigla; h?: Sigla; a?: Sigla}) => <CamisaDe c={camisaNoJogo(s, h && a ? (s === a && s !== h ? uniformesDoJogo(h, a).a : uniformesDoJogo(h, a).h) : null)} {...r} />;
export const CamisaGoleiro = ({s, ...r}: NaTela & {s: Sigla}) => <CamisaDe c={camisaDeGoleiro(corGoleiro(s))} {...r} />;
