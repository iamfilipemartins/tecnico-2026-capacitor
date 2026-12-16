// Uma série do campeonato na aba Tabela: título e situação, o próximo jogo, a classificação com as zonas e os últimos
// jogos, a legenda, e a artilharia, as assistências, os cartões e as melhores notas. Versão web: pTab em painel.js
import {StyleSheet, useWindowDimensions, View} from "react-native";
import type {Div, Jogador, Jogo, LinhaClassificacao} from "@jogo/motor/tipos";
import {DIAS, mediaNota, temporadaTela, textoSerieC, virg, type JogoAgenda} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import {useJogo} from "../../jogo";
import {Cartao, T, comAlfa} from "../../componentes";
import {SuperficieCtx, useCores, type Cores} from "../../tema";
import {NOME_RES, estadoTabela, listasSerie, proxLiga, tabelaDe, ultimos, zona, type Zona} from "./logica";
import {Bolinha, Cartoes, Conta, Nota, Sw, TabelaNomes, Titulo} from "./pecas";
import {useDepois} from "../../aosPoucos";

/** amarelo do playoff e do próximo adversário */
const AMARELO = "#e0b000";
const corZona = (c: Cores, z: Zona) => z === "up" ? c.win : z === "po" ? AMARELO : z === "dn" ? c.loss : "transparent";
const NOME_ZONA = {up: "zona de acesso direto", po: "zona do playoff", dn: "zona de rebaixamento"};

export function Serie({d}: {d: Div}) {
  const G = useJogo()!, t = tabelaDe(G, d), px = proxLiga(G, d), adv = px ? (px.h === G.clube ? px.a : px.h) : null;
  const L = listasSerie(G, t), media = (p: Jogador) => Math.round((mediaNota(G, p) ?? 0) * 10) / 10;
  // as listas de artilharia, assistências, cartões e notas ficam embaixo da classificação: chegam logo depois dela
  const depois = useDepois();
  return (
    <View>
      <View style={estilos.cab}>
        <T v="h2" tam={24}>Série {d} {temporadaTela(G)}</T>
        <T tam={14} muted>{estadoTabela(G, t)}</T>
      </View>
      {px ? <ProxJogo px={px} /> : null}
      <Classificacao G={G} d={d} t={t} adv={adv} />
      <Legenda d={d} adv={!!adv} />
      {d === "B" && textoSerieC(G) ? <T tam={13} muted style={{marginTop: 8, marginHorizontal: 2}} testID="tab-serie-c">{textoSerieC(G)}</T> : null}

      {depois ? <>
        <Titulo>Artilharia da Série {d}</Titulo>
        {L.art.length ? <TabelaNomes testID="tab-art" linhas={L.art.map(p => ({p, valor: <Conta n={p.g} rot="gols" eu={p.c === G.clube} />, fala: `${p.g} gols`}))} />
          : <T muted style={estilos.vazio}>Ainda sem gols.</T>}
        <Titulo>Assistências da Série {d}</Titulo>
        {L.gar.length ? <TabelaNomes linhas={L.gar.map(p => ({p, valor: <Conta n={p.as} rot="assist." eu={p.c === G.clube} />, fala: `${p.as} assistências`}))} />
          : <T muted style={estilos.vazio}>Nenhuma assistência ainda.</T>}
        <Titulo>Cartões da Série {d}</Titulo>
        {L.car.length ? <TabelaNomes linhas={L.car.map(p => ({p, valor: <Cartoes ca={p.ca || 0} cv={p.cv || 0} />, fala: `${p.ca || 0} amarelos e ${p.cv || 0} vermelhos`}))} />
          : <T muted style={estilos.vazio}>Ninguém levou cartão ainda.</T>}
        <Titulo>Melhores notas da Série {d}</Titulo>
        {L.med.length ? (
          <>
            <TabelaNomes linhas={L.med.map(p => ({p, valor: <Nota n={media(p)} />, fala: `média ${virg(media(p).toFixed(1))}`}))} />
            <T muted tam={13} style={estilos.vazio}>Média das notas no campeonato, com pelo menos um terço dos jogos.</T>
          </>
        ) : <T muted style={estilos.vazio}>As notas aparecem depois das primeiras rodadas.</T>}
      </> : null}
    </View>
  );
}

/** o próximo jogo do seu time no campeonato, em cima da tabela */
function ProxJogo({px}: {px: JogoAgenda}) {
  const c = useCores(), dt = px.dt, dd = (n: number) => String(n).padStart(2, "0");
  const quando = `Próximo jogo · ${(px.r ?? 0) + 1}ª rodada · ${DIAS[dt.getDay()]} ${dd(dt.getDate())}/${dd(dt.getMonth() + 1)}`;
  return (
    <SuperficieCtx.Provider value="sumula">
      <View style={[estilos.prox, {backgroundColor: c.bg}]} accessible accessibilityLabel={`${quando}: ${nomeC(px.h)} × ${nomeC(px.a)}`}>
        <T tam={13} muted>{quando}</T>
        <View style={estilos.linha}>
          <Sw s={px.h} style={{marginLeft: 0, marginRight: 4}} /><T tam={15} peso={700}>{nomeC(px.h)} × </T>
          <Sw s={px.a} style={{marginLeft: 0, marginRight: 4}} /><T tam={15} peso={700} style={{flexShrink: 1}} numberOfLines={1}>{nomeC(px.a)}</T>
        </View>
      </View>
    </SuperficieCtx.Provider>
  );
}

// colunas da classificação (as larguras da versão web num celular; acima de 600 de largura, a letra de 15 e 8 de margem
// nas células, como a tabela da versão web fora do @media(max-width:600px)). As letras crescem até 1,3x com a fonte do
// sistema, para as colunas não se atropelarem
const COLS = [["P", 27], ["V", 27], ["E", 27], ["D", 27], ["SG", 34]] as const, MAX = 1.3;
function Classificacao({G, d, t, adv}: {G: Jogo; d: Div; t: LinhaClassificacao[]; adv: string | null}) {
  const c = useCores(), largo = useWindowDimensions().width > 600, tam = largo ? 15 : 13.5, mais = largo ? 16 : 0;
  return (
    <Cartao testID="tabela" style={estilos.tw}>
      <View style={[estilos.lin, estilos.th, {borderBottomColor: c.ink}]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
        <T tam={13} peso={600} muted direita style={estilos.pos} maxFontSizeMultiplier={MAX}>#</T>
        <T tam={13} peso={600} muted style={estilos.cl} maxFontSizeMultiplier={MAX}>Clube</T>
        {COLS.map(([r, w]) => <T key={r} tam={13} peso={600} muted direita style={{width: w + mais, paddingRight: 3}} maxFontSizeMultiplier={MAX}>{r}</T>)}
        <T tam={13} muted direita style={estilos.forma} maxFontSizeMultiplier={MAX}>Últimos</T>
      </View>
      {t.map((x, i) => {
        const z = zona(d, i), eu = x.s === G.clube, ehAdv = x.s === adv, u = ultimos(G, x.s), peso = eu ? 700 : undefined;
        const fala = `${i + 1}º, ${nomeC(x.s)}, ${x.p} pontos, ${x.v} vitórias, ${x.e} empates, ${x.d} derrotas, saldo ${x.sg > 0 ? "+" : ""}${x.sg}`
          + (z ? `, ${NOME_ZONA[z]}` : "") + (eu ? ", seu time" : "") + (ehAdv ? ", próximo adversário" : "")
          + (u.length ? `. Últimos jogos: ${u.map(r => NOME_RES[r]).join(", ")}` : ". Sem jogos ainda");
        return (
          <View key={x.s} style={[estilos.lin, largo && estilos.linLarga, {borderBottomColor: c.line}, eu ? {backgroundColor: c.sel} : ehAdv ? {backgroundColor: comAlfa(AMARELO, 0.16)} : null]} accessible accessibilityLabel={fala}>
            <View style={[estilos.zona, {backgroundColor: corZona(c, z)}]} />
            <T tam={tam} peso={700} num direita style={estilos.pos} maxFontSizeMultiplier={MAX}>{i + 1}</T>
            <View style={[estilos.cl, estilos.linha]}>
              <Sw s={x.s} style={{marginLeft: 0, marginRight: 4}} />
              <T tam={tam} peso={peso} numberOfLines={1} style={{flexShrink: 1}} maxFontSizeMultiplier={MAX}>{nomeC(x.s)}</T>
            </View>
            {[x.p, x.v, x.e, x.d].map((n, k) => <T key={k} tam={tam} num direita peso={k === 0 ? 700 : peso} style={{width: COLS[k][1] + mais, paddingRight: 3}} maxFontSizeMultiplier={MAX}>{n}</T>)}
            <T tam={tam} num direita peso={peso} style={{width: COLS[4][1] + mais, paddingRight: 3}} maxFontSizeMultiplier={MAX}>{x.sg > 0 ? "+" : ""}{x.sg}</T>
            <View style={[estilos.forma, estilos.bolas]}>{u.map((r, k) => <Bolinha key={k} r={r} style={{marginLeft: 3}} />)}</View>
          </View>
        );
      })}
    </Cartao>
  );
}

/** legenda das zonas, das bolinhas e do próximo adversário */
function Legenda({d, adv}: {d: Div; adv: boolean}) {
  const c = useCores();
  const item = (cor: string, rot: string) => <View key={rot} style={estilos.leg}><View style={[estilos.quad, {backgroundColor: cor}]} /><T tam={13} muted>{rot}</T></View>;
  const bola = (r: "V" | "E" | "D") => <View key={r} style={estilos.leg}><Bolinha r={r} style={{marginRight: 5}} /><T tam={13} muted>{NOME_RES[r]}</T></View>;
  return (
    <View style={estilos.legs} aria-hidden>
      {d === "A" ? item(c.loss, "rebaixamento") : [item(c.win, "acesso direto"), item(AMARELO, "playoff"), item(c.loss, "rebaixamento para a C")]}
      {bola("V")}{bola("E")}{bola("D")}
      {adv ? item(comAlfa(AMARELO, 0.45), "próximo adversário") : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cab: {flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginTop: 16, marginHorizontal: 2},
  prox: {marginTop: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, gap: 2},
  linha: {flexDirection: "row", alignItems: "center"},
  tw: {marginTop: 12, paddingTop: 2, paddingBottom: 6, paddingHorizontal: 10},
  lin: {flexDirection: "row", alignItems: "center", minHeight: 37, borderBottomWidth: 1},
  linLarga: {minHeight: 42},
  th: {borderBottomWidth: 2, minHeight: 36},
  zona: {position: "absolute", left: 0, top: 0, bottom: 0, width: 5},
  pos: {width: 32, paddingRight: 3},
  cl: {flex: 1, minWidth: 0, paddingLeft: 6, paddingRight: 4},
  forma: {width: 62},
  bolas: {flexDirection: "row", justifyContent: "flex-end", alignItems: "center"},
  legs: {flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6, marginTop: 8},
  leg: {flexDirection: "row", alignItems: "center"},
  quad: {width: 10, height: 10, borderRadius: 2, marginRight: 5},
  vazio: {marginVertical: 14}
});
