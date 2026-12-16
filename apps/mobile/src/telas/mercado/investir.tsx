// Investir no clube: estádio, categoria de base e comissão técnica, cada um com o que muda e o custo. O primeiro toque abre a
// confirmação (toques logo depois são ignorados, para um toque duplo não gastar). Versão web: investHTML em mercado.js e
// .inv em 07-jogo.css.
import type {ReactNode} from "react";
import {Pressable, StyleSheet, View} from "react-native";
import Svg, {Path} from "react-native-svg";
import {ESTADIOS} from "@dados";
import {capEstadio, r1} from "@jogo/motor/engine/mercado";
import {reais, virg1} from "@jogo/motor/engine/propostas";
import {INV, custoInv, investir, nivelInv, obraDe} from "@jogo/motor/engine/financas";
import type {Jogo} from "@jogo/motor/tipos";
import {Botao, Cartao, T, comAlfa} from "../../componentes";
import {useCores} from "../../tema";
import {fazer, mudarMv, mv, type AlvoInv} from "./estado";
import {B, Bt} from "./comuns";
import {milhar} from "./logica";

/** nível de 0 a 5 em tracinhos */
function Nivel({n}: {n: number}) {
  const c = useCores();
  return (
    <View style={estilos.niv} accessible accessibilityRole="image" accessibilityLabel={`nível ${n} de ${INV.niveis}`}>
      {Array.from({length: INV.niveis}, (_, i) => <View key={i} style={[estilos.nivI, {backgroundColor: i < n ? c.win : comAlfa(c.muted, 0.35)}]} />)}
    </View>
  );
}
/** o botão de investir, ou a confirmação aberta */
function Conf({k, custo, extra, rot, cx}: {k: AlvoInv; custo: number; extra: number; rot: string; cx: number}) {
  const c = useCores();
  if (mv.invC === k) return (
    <View style={[estilos.conf, {borderColor: c.win, backgroundColor: comAlfa(c.win, 0.1)}]} accessibilityRole="alert" accessibilityLabel="Confirmar investimento">
      <T v="peq">Investir <B>{reais(custo)}</B> agora? O caixa fica em {reais(r1(cx - custo))}{extra ? ` e os custos do clube sobem ${reais(extra)} por temporada` : ""}.</T>
      <View style={estilos.confB}>
        <Bt testID={`merc-invno-${k}`} onPress={() => mudarMv(m => { m.invC = null; })}>Cancelar</Bt>
        <Bt pri tamPri={17} testID={`merc-invok-${k}`} onPress={() => {
          if (mv.invC !== k || Date.now() - mv.invT < 450) return;
          mv.invC = null; fazer(G => investir(G, k));
        }}>Investir</Bt>
      </View>
    </View>
  );
  return (
    <View>
      <Botao peq testID={`merc-inv-${k}`} disabled={custo > cx} style={{marginTop: 4}} onPress={() => mudarMv(m => { m.invC = k; m.invT = Date.now(); })}>{`${rot} · ${reais(custo)}`}</Botao>
      {custo > cx ? <T v="peq" tam={14} muted style={{marginTop: 8}}>Falta caixa: custa {reais(custo)}.</T> : null}
    </View>
  );
}
export function Investir({G}: {G: Jogo}) {
  const c = useCores(), s = G.clube, cx = G.cx[s] ?? 0, aberto = mv.invA, ci = custoInv(G, s);
  return (
    <Cartao style={{marginTop: 26}} testID="merc-inv">
      <Pressable testID="merc-inv-abrir" accessibilityRole="button" aria-expanded={aberto} onPress={() => mudarMv(m => { m.invA = !m.invA; })} style={estilos.resumo}>
        <View style={{flex: 1, gap: 4}}>
          <T v="h3" tam={20} accessibilityRole="text">Investir no clube</T>
          <T v="peq" tam={14} muted>Estádio, categoria de base e comissão técnica{ci ? ` · ${reais(ci)} por temporada nos custos` : ""}</T>
        </View>
        <Svg width={16} height={16} viewBox="0 0 16 16" style={{marginTop: 6, transform: [{rotate: aberto ? "180deg" : "0deg"}]}}>
          <Path d="M3 6l5 5 5-5" stroke={c.muted} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {aberto ? <><Estadio G={G} cx={cx} /><Base G={G} cx={cx} /><Comissao G={G} cx={cx} /></> : null}
    </Cartao>
  );
}
/** estádio: a capacidade, a ampliação em obra e o público dos jogos em casa (ajuda a ver se vale ampliar) */
function Estadio({G, cx}: {G: Jogo; cx: number}) {
  const s = G.clube, cap = capEstadio(s, G), obra = obraDe(G, s), alvo = Math.max(cap, obra), nova = Math.min(INV.est.max, alvo + INV.est.passo);
  const js = (G.camp || []).filter(c => c.casa && c.pu), med = js.length ? Math.round(js.reduce((a, c) => a + (c.pu ?? 0), 0) / js.length) : 0, lot = js.filter(c => (c.pu ?? 0) >= (c.cp ?? 0) * 0.97).length;
  const pub = js.length ? `Nesta temporada: média de ${milhar(med)} torcedores (${Math.round(med / cap * 100)}% da capacidade), ${lot} de ${js.length} ${js.length === 1 ? "jogo lotado" : "jogos lotados"}.` : "O público dos jogos em casa desta temporada aparece aqui.";
  return (
    <Item titulo="Estádio">
      <T v="peq" style={estilos.p}>{ESTADIOS[s]?.[0] || "Estádio"}: <B>{milhar(cap)} lugares</B>{obra > cap ? `. Ampliação para ${milhar(obra)} pronta para a temporada ${G.temp + 1}` : ""}.</T>
      <T v="peq" tam={14} muted style={estilos.p}>{pub} Mais lugares rendem mais nos jogos grandes e nos clássicos; a manutenção do estádio cresce com ele.</T>
      {alvo >= INV.est.max ? <T v="peq" tam={14} muted style={estilos.p}>Chegou ao limite de {milhar(INV.est.max)} lugares.</T>
        : <Conf k="est" custo={r1((nova - alvo) / 1000 * INV.est.porMil)} extra={r1((nova - alvo) / 1000 * INV.est.anualMil)} rot={`Ampliar: +${milhar(nova - alvo)} lugares`} cx={cx} />}
    </Item>
  );
}
function Base({G, cx}: {G: Jogo; cx: number}) {
  const n = nivelInv(G, G.clube, "base");
  return (
    <Item titulo="Categoria de base" nivel={n}>
      <T v="peq" tam={14} muted style={estilos.p}>{n ? `Hoje: jovens revelados com +${virg1(1.5 * n)} de força e de potencial, ${8 + 2 * n}% de chance de joia${n >= 3 ? " e um jovem a mais por ano" : ""}.` : "Sem investimento: jovens no padrão do clube."} A base revela jovens uma vez por ano, na pré-temporada.</T>
      {n >= INV.niveis ? <T v="peq" tam={14} muted style={estilos.p}>Nível máximo.</T> : <Conf k="base" custo={INV.base.custo[n]} extra={INV.base.anual} rot={`Subir para o nível ${n + 1}`} cx={cx} />}
    </Item>
  );
}
function Comissao({G, cx}: {G: Jogo; cx: number}) {
  const n = nivelInv(G, G.clube, "com");
  return (
    <Item titulo="Comissão técnica" nivel={n}>
      <T v="peq" tam={14} muted style={estilos.p}>{n ? `Hoje: ${4 * n}% menos cansaço no jogo, ${6 * n}% menos desgaste em semana de dois jogos, ${7 * n}% menos lesões e ${6 * n}% menos tempo de recuperação.` : "Preparação física e departamento médico no padrão."} Cada nível: 4% menos cansaço, 6% menos desgaste, 7% menos lesões e 6% menos tempo fora.</T>
      {n >= INV.niveis ? <T v="peq" tam={14} muted style={estilos.p}>Nível máximo.</T> : <Conf k="com" custo={INV.com.custo[n]} extra={INV.com.anual} rot={`Subir para o nível ${n + 1}`} cx={cx} />}
    </Item>
  );
}
function Item({titulo, nivel, children}: {titulo: string; nivel?: number; children: ReactNode}) {
  const c = useCores();
  return (
    <View style={[estilos.item, {borderTopColor: c.line}]}>
      <View style={estilos.itemH}><T v="h3" tam={17}>{titulo}</T>{nivel != null ? <Nivel n={nivel} /> : null}</View>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  resumo: {flexDirection: "row", alignItems: "flex-start", gap: 10, minHeight: 44},
  item: {borderTopWidth: 1, marginTop: 14, paddingTop: 14},
  itemH: {flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6},
  p: {marginBottom: 8},
  niv: {flexDirection: "row", gap: 3},
  nivI: {width: 14, height: 6, borderRadius: 3},
  conf: {marginTop: 6, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, gap: 10},
  confB: {flexDirection: "row", justifyContent: "flex-end", gap: 10}
});
