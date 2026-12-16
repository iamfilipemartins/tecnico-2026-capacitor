// A Copa na aba Tabela: o campeão (ou o seu próximo jogo e a fase atual, com o sorteio e os placares da ida), os
// resultados de cada fase (ida, volta e pênaltis) e a artilharia. Versão web: copaHTML e listaRes em resumos.js
import {StyleSheet, View} from "react-native";
import {FINAL_COPA, NOMES} from "@dados";
import type {Sigla} from "@jogo/motor/tipos";
import {COPA, diaCopa} from "@jogo/motor/engine/copa";
import {copaCampanha} from "@jogo/motor/engine/premios";
import {MESES_L} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import {useJogo} from "../../jogo";
import {Cartao, T} from "../../componentes";
import {titulo, useCores} from "../../tema";
import {artilhariaCopa, notasRes, situacaoCopa, type PlacarCopa} from "./logica";
import {Conta, Sw, TabelaNomes, Titulo} from "./pecas";

export function Copa() {
  const G = useJogo()!, C = G.copa, clube = nomeC(G.clube);
  if (!C) return <T muted style={estilos.nota}>A {NOMES.copa} começa na próxima temporada.</T>;
  const art = artilhariaCopa(G);
  let atual = null;
  if (C.campeao) atual = (
    <Cartao style={estilos.campeao}>
      <T tam={34} accessible={false} aria-hidden>🏆</T>
      <View style={{flex: 1, gap: 2}}>
        <T tam={13}>Campeão da {NOMES.copa} {G.temp}</T>
        <View style={estilos.linha}><Sw s={C.campeao} style={{marginLeft: 0}} /><T tam={20} peso={700}>{nomeC(C.campeao)}</T></View>
        <T muted>Vice: {C.vice ? nomeC(C.vice) : ""}</T>
      </View>
    </Cartao>
  );
  else {
    const {vivo, fin, sl, volta, ve} = situacaoCopa(G), d = fin ? diaCopa(G.temp, sl[0]) : null;
    atual = (
      <>
        <T tam={15} style={{marginTop: 12}}>
          {vivo ? (ve ? <>Seu próximo jogo na Copa{fin ? "" : volta ? " (volta)" : " (ida)"}: <T tam={15} peso={700}>{nomeC(ve[0])} × {nomeC(ve[1])}</T>.</> : `O ${clube} entra na segunda fase.`)
            : `O ${clube} está fora da Copa (${copaCampanha(G).toLowerCase()}).`}
        </T>
        <Titulo nivel={2}>
          {COPA.nomes[C.fase]} <T v="h3" tam={20} muted accessibilityRole="text">· {d ? `domingo, ${d.getDate()} de ${MESES_L[d.getMonth()].toLowerCase()}, no ${FINAL_COPA[0]} (${FINAL_COPA[2]}) · jogo único, sem outros jogos na semana` : `ida depois da rodada ${sl[0]}, volta depois da ${sl[1]}`}</T>
        </Titulo>
        {volta ? (
          <>
            <Resultados js={C.jogos.map(([a, b], k) => ({h: a, a: b, gh: C.ida![k][0], ga: C.ida![k][1]}))} />
            <T muted style={estilos.nota8}>Placares da ida. A volta é na casa do segundo time; empate no agregado vai para os pênaltis.</T>
          </>
        ) : (
          <>
            <Confrontos js={C.jogos} />
            {fin ? null : <T muted style={estilos.nota8}>A ida é na casa do primeiro time; a volta, na do segundo.</T>}
          </>
        )}
        {C.fase === 0 ? <T muted style={estilos.nota8}>Já classificados para a segunda fase: os 20 da Série A e {C.diretos.filter(s => !G.div.A.includes(s)).map(nomeC).join(", ")}.</T> : null}
      </>
    );
  }
  return (
    <View>
      {atual}
      {C.res.slice().reverse().map(r => (
        <View key={r.fase}>
          <Titulo nivel={2}>{COPA.nomes[r.fase]}</Titulo>
          <Resultados js={r.jogos} />
        </View>
      ))}
      {art.length ? (
        <>
          <Titulo nivel={2}>Artilharia da Copa</Titulo>
          <TabelaNomes jogos={false} linhas={art.map(([p, g]) => ({p, valor: <Conta n={g} rot={g === 1 ? "gol" : "gols"} eu={p.c === G.clube} />, fala: `${g} gol${g === 1 ? "" : "s"}`}))} />
        </>
      ) : null}
    </View>
  );
}

/** a linha de um jogo: mandante à direita da coluna do meio, visitante à esquerda (versão web: ul.res) */
function Linha({h, a, meio, notas = [], fala, k}: {h: Sigla; a: Sigla; meio: string; notas?: string[]; fala: string; k: number}) {
  const G = useJogo()!, c = useCores(), eu = h === G.clube || a === G.clube, peso = eu ? 700 : undefined;
  return (
    <View style={[estilos.lin, {borderTopColor: c.line, borderTopWidth: k ? 1 : 0}, notas.length ? estilos.linPen : null, eu && {backgroundColor: c.panel}]} accessible accessibilityLabel={fala + (eu ? ", seu time" : "")}>
      <View style={[estilos.lado, {justifyContent: "flex-end"}]}><T tam={15} peso={peso} numberOfLines={1} style={{flexShrink: 1}}>{nomeC(h)}</T><Sw s={h} /></View>
      <View style={estilos.meio}>
        <T style={[estilos.placar, notas.length ? {lineHeight: 20} : null]} num>{meio}</T>
        {notas.map(n => <T key={n} tam={10.5} peso={600} muted style={estilos.pen}>{n}</T>)}
      </View>
      <View style={estilos.lado}><Sw s={a} /><T tam={15} peso={peso} numberOfLines={1} style={{flexShrink: 1}}>{nomeC(a)}</T></View>
    </View>
  );
}
/** placares (da fase jogada ou da ida), com ida e volta, agregado e pênaltis embaixo */
export function Resultados({js}: {js: PlacarCopa[]}) {
  return (
    <Cartao style={estilos.res}>
      {js.map((j, k) => { const ns = notasRes(j); return <Linha key={k} k={k} h={j.h} a={j.a} meio={`${j.gh} × ${j.ga}`} notas={ns} fala={`${nomeC(j.h)} ${j.gh}, ${nomeC(j.a)} ${j.ga}${ns.length ? ` (${ns.join(", ")})` : ""}`} />; })}
    </Cartao>
  );
}
/** os confrontos sorteados, ainda sem placar */
function Confrontos({js}: {js: [Sigla, Sigla][]}) {
  return <Cartao style={estilos.res}>{js.map(([a, b], k) => <Linha key={a} k={k} h={a} a={b} meio="×" fala={`${nomeC(a)} contra ${nomeC(b)}`} />)}</Cartao>;
}
const estilos = StyleSheet.create({
  linha: {flexDirection: "row", alignItems: "center"},
  campeao: {flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, marginTop: 12},
  nota: {marginTop: 16},
  nota8: {marginTop: 8},
  res: {marginTop: 8, paddingVertical: 2, paddingHorizontal: 12},
  lin: {flexDirection: "row", alignItems: "center", gap: 8, minHeight: 34},
  linPen: {paddingVertical: 4},
  lado: {flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center"},
  meio: {width: 54, alignItems: "center"},
  placar: {fontFamily: titulo(800), fontSize: 18, lineHeight: 22, textAlign: "center"},
  pen: {lineHeight: 12, textAlign: "center"}
});
