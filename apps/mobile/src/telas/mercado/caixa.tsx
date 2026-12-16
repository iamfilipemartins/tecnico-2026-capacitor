// Caixa do clube: caixa, folha salarial e elenco, a janela de transferências, a previsão para o fim da temporada, as
// receitas e despesas e os custos do clube. Versão web: caixaHTML, balancoHTML e custosHTML em mercado.js, previsaoHTML
// em negociacoes.js; .mcx, table.bal e .prev em 07-jogo.css.
import {StyleSheet, Text, View} from "react-native";
import {ECO, cotaTV, elencoDe, folhaMes, novoBalanco, porte} from "@jogo/motor/engine/mercado";
import {janelaAberta} from "@jogo/motor/engine/negociacao";
import {virg1} from "@jogo/motor/engine/propostas";
import {custoClube} from "@jogo/motor/engine/financas";
import {mi} from "@jogo/motor/consultas";
import type {Balanco, Jogo} from "@jogo/motor/tipos";
import {Cartao, Detalhes, T} from "../../componentes";
import {texto, titulo, useCores} from "../../tema";
import {janelaTxt, previsao, proxManut, totais} from "./logica";
import {B, useCoresMerc} from "./comuns";

/** um dos três números do alto: rótulo e o número com a unidade menor (três colunas: as letras crescem até 1,3x) */
function Num({rot, v, pre, un, neg, flex}: {rot: string; v: string | number; pre?: string; un: string; neg?: boolean; flex: number}) {
  const c = useCores();
  return (
    <View style={{flex, gap: 1, minWidth: 0}} accessible accessibilityLabel={`${rot}: ${pre ?? ""}${v}${un}`}>
      <T v="rot" tam={12.5} muted maxFontSizeMultiplier={1.3}>{rot}</T>
      <Text style={[estilos.num, {color: neg ? c.loss : c.ink}]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {pre ? <Text style={[estilos.un, {color: c.muted}]}>{pre}</Text> : null}{v}<Text style={[estilos.un, {color: c.muted}]}>{un}</Text>
      </Text>
    </View>
  );
}
export function Caixa({G, topo}: {G: Jogo; topo: number}) {
  const c = useCores(), x = useCoresMerc(), cx = G.cx[G.clube] ?? 0, n = elencoDe(G, G.clube).length, fol = folhaMes(G, G.clube), on = janelaAberta(G);
  return (
    <Cartao style={{marginTop: topo}} testID="merc-caixa">
      <View style={estilos.nums}>
        {Math.abs(cx) >= 0.95 ? <Num rot="Caixa" pre="R$ " v={virg1(cx)} un=" mi" neg={cx < 0} flex={1.2} /> : <Num rot="Caixa" pre="R$ " v={Math.round(cx * 1000)} un=" mil" neg={cx < 0} flex={1.2} />}
        {fol >= 1000 ? <Num rot="Folha salarial" v={virg1(fol / 1000)} un=" mi/mês" flex={1} /> : <Num rot="Folha salarial" v={fol} un=" mil/mês" flex={1} />}
        <Num rot="Elenco" v={n} un={"/" + ECO.max} neg={n > ECO.max} flex={0.62} />
      </View>
      <View style={[estilos.jan, {backgroundColor: on ? x.janOn : c.panel}]}>
        <T v="peq" tam={14} peso={600} cor={on ? c.win : c.muted}>{janelaTxt(G)}</T>
      </View>
      {cx < 0 ? <T v="peq" tam={14} peso={600} cor={c.loss} style={estilos.negt}>Caixa negativo: não dá para comprar nem contratar. Venda ou dispense jogadores para equilibrar.</T> : null}
      {n > ECO.max ? <T v="peq" tam={14} peso={600} cor={c.loss} style={estilos.negt}>O elenco passou do limite de {ECO.max}: para contratar, venda ou dispense antes.</T> : null}
      <Previsao G={G} />
      <View style={{marginTop: 6}}>
        <Detalhes mini resumo="Receitas e despesas da temporada" testID="merc-balanco">
          <TabelaBalanco b={G.bal || novoBalanco()} />
          <T v="mini" tam={13} muted style={estilos.miniP}>Cota de TV de {mi(cotaTV(G, G.clube))} por temporada, patrocínio, salários e custos do clube pagos a cada rodada; bilheteria nos jogos em casa. A premiação do campeonato e o bônus do patrocínio por meta são pagos no fim da temporada.</T>
        </Detalhes>
        <Custos G={G} />
      </View>
    </Cartao>
  );
}
/** previsão do caixa no fim da temporada (só na liga e no playoff) */
function Previsao({G}: {G: Jogo}) {
  const c = useCores(), x = previsao(G);
  if (!x) return null;
  return (
    <View style={{marginTop: 10}}>
      <T v="peq" tam={14}>Previsão para o fim da temporada: <B cor={x.prev < 0 ? c.loss : undefined}>{mi(x.prev)}</B></T>
      <T v="mini" muted>Salários, custos do clube, TV e patrocínio das {x.n} rodadas que faltam, {x.casa} jogos em casa pela renda média e {mi(x.premio)} de premiação pelo {x.pos + 1}º lugar.</T>
    </View>
  );
}
/** receitas, despesas e saldo da temporada (cx: o caixa no fim, nos resumos) */
export function TabelaBalanco({b, cx}: {b: Balanco; cx?: number}) {
  const c = useCores(), t = totais(b);
  const l = (r: string, v: number, tot?: boolean, cor?: string) => (
    <View key={r} style={[estilos.bl, {borderTopColor: c.line}]} accessible accessibilityLabel={`${r}: ${mi(v)}`}>
      <T v="peq" peso={tot ? 700 : 400} style={{flex: 1}}>{r}</T>
      <T v="peq" peso={tot ? 700 : 400} num cor={cor}>{mi(v)}</T>
    </View>
  );
  return (
    <View>
      {l("Cota de TV", b.tv)}{l("Patrocínio", b.pat || 0)}{l("Bilheteria", b.bil)}{l("Premiação", b.prem)}{l("Vendas", b.vend)}{l("Receitas", t.rec, true)}
      {l("Salários e multas", b.sal)}{l("Custos do clube", b.cus || 0)}{l("Manutenção", b.man || 0)}{b.inv ? l("Investimentos", b.inv) : null}{l("Compras", b.comp)}
      {l("Despesas", t.des, true)}{l("Saldo", t.sal, true, t.sal < 0 ? c.loss : c.win)}{cx != null ? l("Caixa no fim", cx, true) : null}
    </View>
  );
}
/** custos do clube e as próximas manutenções das estruturas */
function Custos({G}: {G: Jogo}) {
  return (
    <Detalhes mini resumo="Custos do clube e manutenção" testID="merc-custos">
      <T v="mini" tam={13} style={estilos.miniP}>Custos do clube: <B>{mi(custoClube(G, G.clube))}</B> por temporada (funcionários, viagens, concentração, departamento médico), pagos a cada rodada. São {Math.round(ECO.custo[porte(G.clube)] * 100)}% das receitas de TV, patrocínio e bilheteria: quanto maior o clube, maior a estrutura.</T>
      <T v="mini" tam={13} style={estilos.miniP}>Manutenção das estruturas, paga no começo de cada temporada (uma por vez, em rodízio):</T>
      <View style={estilos.manut}>
        {proxManut(G).map(m => (
          <View key={m.t} style={estilos.manutL}><T v="peq" tam={14} aria-hidden>•</T><T v="peq" tam={14} style={{flex: 1}}>{m.t}: {m.nome}, {mi(m.v)}</T></View>
        ))}
      </View>
      <T v="mini" tam={13} muted style={{marginBottom: 6}}>Na Série B a manutenção custa 40% menos.</T>
    </Detalhes>
  );
}

const estilos = StyleSheet.create({
  nums: {flexDirection: "row", gap: 12},
  num: {fontFamily: titulo(800), fontSize: 27, lineHeight: 30, fontVariant: ["tabular-nums"]},
  un: {fontFamily: texto(600), fontSize: 12.5},
  jan: {marginTop: 12, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 9},
  negt: {marginTop: 10},
  miniP: {marginTop: 8},
  bl: {flexDirection: "row", alignItems: "baseline", gap: 8, paddingVertical: 5, paddingHorizontal: 2, borderTopWidth: 1},
  manut: {marginTop: 4, marginBottom: 6, paddingLeft: 6, gap: 2},
  manutL: {flexDirection: "row", gap: 8}
});
