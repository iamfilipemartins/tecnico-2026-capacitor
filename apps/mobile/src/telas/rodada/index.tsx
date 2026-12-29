// Tela do fim da rodada (depois do apito final, até "Siga para a próxima rodada"): os eventos do jogo narrados, o resumo
// da temporada no fim dela, o placar do seu jogo com os lances, as estatísticas, o público e o craque, o playoff, as
// escalações com as notas, as manchetes e os resultados da rodada (e da Copa). Sem o seu time (Copa assistida, final), só
// os resultados. Versão web: pJogo em resumos.js
import {useEffect, useMemo, useState} from "react";
import {StyleSheet, Text, View} from "react-native";
import {meuJogo} from "@jogo/motor/consultas";
import {divDe} from "@jogo/motor/engine/temporada";
import {lancesParaRever} from "@jogo/motor/rever";
import type {Jogo} from "@jogo/motor/tipos";
import {Aviso, Cartao, Placar, T} from "../../componentes";
import {useJogo} from "../../jogo";
import {useCores} from "../../tema";
import {Bloco} from "./Bloco";
import {Escalacoes} from "./Escalacoes";
import {Craque, Estatisticas, Publico} from "./Estatisticas";
import {Eventos} from "./Eventos";
import {Narrados} from "./Narrados";
import {Resultados} from "./Resultados";
import {BotaoRever, Rever} from "./Rever";
import type {LinhaRes} from "./logica";
import {Playoff, ResumoTemporada} from "./Temporada";
import {prepara3D} from "../aovivo/Replay3D";

/** manchetes do fim da rodada */
function Manchetes({G}: {G: Jogo}) {
  const c = useCores(); if (!G.manch?.length) return null;
  return (
    <Cartao style={{marginTop: 26}}>
      <T v="h2" tam={24} style={{marginBottom: 10}}>Manchetes da rodada</T>
      <View style={{marginTop: -4}}>
        {G.manch.map((x, i) => (
          <View key={i} style={[estilos.manch, i > 0 && {borderTopWidth: 1, borderTopColor: c.line}]}>
            <Text style={estilos.ic} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>{x.ic}</Text>
            <T tam={15} style={{flex: 1, lineHeight: 20}}>{x.t}</T>
          </View>
        ))}
      </View>
    </Cartao>
  );
}

/** os resultados da rodada (a série do seu clube primeiro), da fase da Copa e da Copa do meio da semana */
function Rodada({G}: {G: Jogo}) {
  const U = G.ult; if (!U) return null;
  const d = divDe(G, G.clube), listas: [string, LinhaRes[]][] = [];
  if (U.tipo === "copa") listas.push([U.rot, U.A]);
  else for (const x of d === "A" ? ["A", "B"] as const : ["B", "A"] as const) if (U[x].length) listas.push([`${U.rot} · Série ${x}`, U[x]]);
  if (U.copa) listas.push([U.copa.rot, U.copa.jogos]);
  return listas.map(([rot, js], i) => <Bloco key={rot} titulo={rot}><Resultados jogos={js} clube={G.clube} testID={i ? undefined : "resultados"} /></Bloco>);
}

export function TelaRodada() {
  useEffect(prepara3D, []);  // os replays em 3D ficam prontos antes do próximo jogo
  const G = useJogo()!, meu = meuJogo(G);  // a casca só abre a tela com o jogo aberto
  // os lances do seu jogo para rever, e qual deles está na janela (null: fechada)
  const lances = useMemo(() => lancesParaRever(G, meu), [G, meu]), [rever, setRever] = useState<number | null>(null);
  return (
    // a casca tem 16 em cima; a versão web, 4: cada bloco usa a margem dela
    <View style={{marginTop: -12}}>
      {G.aviso ? <Aviso style={{marginTop: 16}}>{G.aviso}</Aviso> : null}
      {meu?.narr?.length ? <Narrados narr={meu.narr} h={meu.h} a={meu.a} /> : null}
      {G.fase === "fim" && G.resumo ? <ResumoTemporada G={G} /> : null}
      {meu ? (
        <Bloco>
          <Placar testID="rodada-placar" h={meu.h} a={meu.a} rot={G.ult!.rot + (meu.cl ? ` · ${meu.cl}` : "")} gh={meu.gh} ga={meu.ga}
            estado={meu.pen ? `pên. ${meu.pen.h} × ${meu.pen.a}` : undefined}>
            <BotaoRever l={lances} aoAbrir={setRever} />
            <Eventos G={G} j={meu} rever={lances} aoRever={setRever} />
            <Estatisticas j={meu} />
            <Publico j={meu} />
            <Craque G={G} j={meu} />
          </Placar>
          <Rever G={G} j={meu} l={lances} k={rever} rot={G.ult!.rot + (meu.cl ? ` · ${meu.cl}` : "")} mudar={setRever} />
        </Bloco>
      ) : null}
      <Playoff G={G} />
      {meu?.L ? <Bloco titulo="Escalações"><Escalacoes G={G} j={meu} nt={meu.nt} /></Bloco> : null}
      <Manchetes G={G} />
      <Rodada G={G} />
    </View>
  );
}
const estilos = StyleSheet.create({
  manch: {flexDirection: "row", alignItems: "baseline", gap: 10, paddingVertical: 9},
  ic: {fontSize: 15, lineHeight: 20}
});
