// Campanha: a posição do seu clube rodada a rodada (com as faixas da tabela) e o desempenho em casa e fora. Tocar ou
// passar o dedo no gráfico mostra a rodada. Versão web: campanha.js
import {useState} from "react";
import {StyleSheet, View} from "react-native";
import Svg, {Circle, G as Grupo, Line, Path, Rect, Text as SvgText} from "react-native-svg";
import {divDe} from "@jogo/motor/engine/temporada";
import {nomeC} from "@jogo/motor/texto";
import type {Jogo} from "@jogo/motor/tipos";
import {Cartao, T} from "../../componentes";
import {texto, useCores} from "../../tema";
import {GC, gcX, gcY, linhaCampanha, linhaQuadro, rodadaEm, textoRodada, zonasCampanha} from "./logica";

const COLS = ["", "J", "V", "E", "D", "GP", "GC", "Pts", "Aprov."], LARG = [0, 28, 28, 24, 24, 32, 32, 34, 50];

export function Campanha({G}: {G: Jogo}) {
  const c = useCores(), [w, setW] = useState(0), [sel, setSel] = useState<number | null>(null);
  const pos = G.posH || [];
  if (!pos.some(p => p != null)) return null;
  const u = pos.length - 1, i = sel != null && sel <= u && pos[sel] != null ? sel : u, tip = textoRodada(G, i);
  const toque = (x: number) => { if (!w) return; const r = rodadaEm(pos, x / w * GC.W); if (r != null && r !== sel) setSel(r); };
  const fonte = {fontFamily: texto(500), fontSize: 10.5, fill: c.muted};
  const camp = G.camp.slice(0, 38).filter(x => x.r);
  return (
    <Cartao style={estilos.sec} testID="campanha">
      <T v="h2">Campanha</T>
      <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{marginTop: 4}}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => true}
        onResponderGrant={e => toque(e.nativeEvent.locationX)} onResponderMove={e => toque(e.nativeEvent.locationX)}
        accessible accessibilityRole="image" accessibilityLabel={`Posição do ${nomeC(G.clube)} rodada a rodada: agora em ${pos[u]}º`}>
        {w ? (
          <View pointerEvents="none">
            <Svg width={w} height={w * GC.H / GC.W} viewBox={`0 0 ${GC.W} ${GC.H}`}>
              <Grupo>
                {zonasCampanha(divDe(G, G.clube)).map(z => (
                  <Grupo key={z.rot}>
                    <Rect x={GC.L} y={gcY(z.a) - 4} width={GC.W - GC.L - GC.R} height={gcY(z.b) - gcY(z.a) + 8} fill={z.cls === "zr" ? c.loss : c.win} fillOpacity={z.cls === "zb" ? 0.13 : z.cls === "zc" ? 0.06 : 0.11} />
                    <SvgText x={GC.W - GC.R - 3} y={(gcY(z.a) + gcY(z.b)) / 2 + 4} textAnchor="end" fontFamily={texto(700)} fontSize={10} fill={c.muted}>{z.rot}</SvgText>
                  </Grupo>
                ))}
              </Grupo>
              {[1, 5, 10, 15, 20].map(p => (
                <Grupo key={p}>
                  <Line x1={GC.L} x2={GC.W - GC.R} y1={gcY(p)} y2={gcY(p)} stroke={c.line} strokeWidth={1} />
                  <SvgText x={GC.L - 6} y={gcY(p) + 4} textAnchor="end" {...fonte}>{`${p}º`}</SvgText>
                </Grupo>
              ))}
              {[1, 10, 19, 28, 38].map(r => <SvgText key={r} x={gcX(r - 1)} y={GC.H - 5} textAnchor="middle" {...fonte}>{String(r)}</SvgText>)}
              <Path d={linhaCampanha(pos)} fill="none" stroke={c.pitch} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {pos[u] != null ? <Circle cx={gcX(u)} cy={gcY(pos[u])} r={4.5} fill={c.pitch} stroke={c.bg} strokeWidth={2} /> : null}
              {sel != null && pos[i] != null ? <Circle cx={gcX(i)} cy={gcY(pos[i])} r={5} fill="none" stroke={c.ink} strokeWidth={2} /> : null}
            </Svg>
          </View>
        ) : <View style={{aspectRatio: GC.W / GC.H}} />}
      </View>
      <T v="mini" tam={13.5} muted accessibilityLiveRegion="polite" style={{marginTop: 6, minHeight: 19}}>
        {tip ? <T v="mini" tam={13.5} peso={700}>{tip[0]}</T> : null}{tip ? tip[1] : ""}
      </T>
      <View style={{marginTop: 10}} accessibilityLabel="Desempenho em casa e fora">
        <View style={[estilos.lin, {borderBottomColor: c.ink, borderBottomWidth: 2}]}>
          {COLS.map((t, k) => <T key={k} v="mini" tam={12} peso={600} muted direita={k > 0} style={k ? {width: LARG[k]} : estilos.rot}>{t}</T>)}
        </View>
        {([["Casa", camp.filter(x => x.casa)], ["Fora", camp.filter(x => !x.casa)], ["Total", camp]] as const).map(([rot, cs]) => {
          const v = linhaQuadro([...cs]), tot = rot === "Total";
          return (
            <View key={rot} style={[estilos.lin, {borderBottomColor: c.line}]} accessible accessibilityLabel={`${rot}: ${v[0]} jogos, ${v[1]} vitórias, ${v[2]} empates, ${v[3]} derrotas, ${v[4]} gols pró, ${v[5]} contra, ${v[6]} pontos, aproveitamento ${v[7]}`}>
              <T v="peq" tam={14} peso={tot ? 700 : 400} style={estilos.rot}>{rot}</T>
              {v.map((n, k) => <T key={k} v="peq" tam={14} num peso={tot ? 700 : 400} direita style={{width: LARG[k + 1]}}>{n}</T>)}
            </View>
          );
        })}
      </View>
    </Cartao>
  );
}
const estilos = StyleSheet.create({
  sec: {marginTop: 26},
  lin: {flexDirection: "row", alignItems: "center", paddingVertical: 6, borderBottomWidth: 1},
  rot: {flex: 1}
});
