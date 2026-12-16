// Aba Calendário: o desgaste (quem joga duas vezes na semana) e os lesionados, e os jogos do seu clube na temporada mês a
// mês: dia da semana e data, competição, adversário (casa ou fora), resultado colorido e o próximo jogo, que vai para o
// meio da tela ao abrir a aba. Versão web: pCal e linhaCal em calendario.js
import {useEffect, useRef, type ReactNode, type RefObject} from "react";
import {StyleSheet, View, type ViewInstance} from "react-native";
import {FINAL_COPA} from "@dados";
import type {Jogador} from "@jogo/motor/tipos";
import {lesionado, semanasFora} from "@jogo/motor/engine/nucleo";
import {elencoDe} from "@jogo/motor/engine/mercado";
import {DIAS, agendaClube, nomeCurto, type JogoAgenda} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import {useJogo} from "../../jogo";
import {useRolagem} from "../../rolagem";
import {Camisa, Cartao, T} from "../../componentes";
import {FIXAS, titulo, useCores, useEscuro} from "../../tema";
import {adversario, ddmm, falaJogo, porMes} from "./logica";
import {useAosPoucos} from "../../aosPoucos";

export function TelaCalendario() {
  const G = useJogo(), rol = useRolagem(), proxRef = useRef<ViewInstance>(null);
  // ao abrir a aba, o próximo jogo vai para o meio da tela
  useEffect(() => { const id = requestAnimationFrame(() => rol.rolarAte(proxRef)); return () => cancelAnimationFrame(id); }, [rol]);
  const xs = G ? agendaClube(G) : [], prox = xs.find(x => !x.res && !x.futuro && !x.passado);
  // ao abrir, os jogos até uma tela depois do próximo (que vai para o meio da tela); os outros logo depois
  const lim = useAosPoucos(xs.length, 50, prox ? xs.indexOf(prox) + 1 : 0);
  if (!G) return <View />;
  const el = elencoDe(G, G.clube);
  const cans = el.filter(p => p.dg).sort((a, b) => (b.dg ?? 0) - (a.dg ?? 0)), les = el.filter(lesionado).sort((a, b) => (a.lv ?? 0) - (b.lv ?? 0));
  return (
    <View>
      <Cartao style={{marginTop: 14}}>
        <T v="h3" tam={20} aria-level={2}>Desgaste</T>
        {cans.length ? (
          <>
            <T tam={14} style={estilos.p}>Jogaram há pouco e têm outro jogo nesta semana: começam o próximo com menos fôlego.</T>
            <Fichas ps={cans} txt={p => `${nomeCurto(p.n)} · fôlego ${100 - (p.dg ?? 0)}`} />
          </>
        ) : <T tam={14} style={estilos.p}>Ninguém desgastado agora. Nas semanas com dois jogos (Copa na quarta e campeonato no fim de semana), quem joga os dois começa o segundo com menos fôlego: até 80, com 90 minutos no primeiro.</T>}
      </Cartao>
      {les.length ? (
        <Cartao style={{marginTop: 26}} testID="cal-les">
          <T v="h3" tam={20} aria-level={2}>Lesionados</T>
          <T tam={14} style={estilos.p}>A lesão conta em semanas: numa semana com Copa e campeonato, o jogador perde os dois jogos.</T>
          <Fichas ps={les} txt={p => { const n = semanasFora(p); return `${nomeCurto(p.n)} · ${n} semana${n > 1 ? "s" : ""} · volta a partir de ${ddmm(p.lv ?? 0)}`; }} />
        </Cartao>
      ) : null}
      {porMes(xs.slice(0, lim)).map(m => (
        <View key={m.rot}>
          <T accessibilityRole="header" aria-level={2} style={estilos.mes}>{m.rot}</T>
          <Cartao style={estilos.gr}>
            {m.jogos.map((x, k) => <LinhaJogo key={x.rot} x={x} k={k} prox={x === prox} refProx={x === prox ? proxRef : undefined} />)}
          </Cartao>
        </View>
      ))}
    </View>
  );
}

/** os nomes em pílulas (desgaste e lesões) */
function Fichas({ps, txt}: {ps: Jogador[]; txt: (p: Jogador) => ReactNode}) {
  const c = useCores();
  return <View style={estilos.fichas}>{ps.map(p => <View key={p.id} style={[estilos.ficha, {backgroundColor: c.panel}]}><T tam={13.5} peso={600}>{txt(p)}</T></View>)}</View>;
}

// as colunas do dia e do resultado crescem até 1,3x com a fonte do sistema (o nome do adversário, sem limite)
const MAX = 1.3;
/** um jogo: dia, competição (e a semana com 2 jogos), adversário e resultado (ou "próximo jogo") */
function LinhaJogo({x, k, prox, refProx}: {x: JogoAgenda; k: number; prox: boolean; refProx?: RefObject<ViewInstance | null>}) {
  const G = useJogo()!, c = useCores(), escuro = useEscuro(), {adv, onde} = adversario(G, x), rs = x.res;
  const corRes = rs?.r === "V" ? c.win : rs?.r === "D" ? c.loss : c.ink;
  const fundoRes = rs?.r === "V" ? (escuro ? "#173a26" : "#e3f3e8") : rs?.r === "D" ? (escuro ? "#3e1b1b" : "#fbe5e5") : c.panel;
  return (
    <View ref={refProx} collapsable={false} testID={prox ? "cal-prox" : undefined} accessible accessibilityLabel={falaJogo(G, x, prox)}
      style={[estilos.li, {borderTopColor: c.line, borderTopWidth: k ? 1 : 0}, prox && {backgroundColor: c.sel}]}>
      <View style={estilos.dt}>
        <T tam={11.5} peso={600} muted maxFontSizeMultiplier={MAX}>{DIAS[x.dt.getDay()]}</T>
        <T maxFontSizeMultiplier={MAX} style={[estilos.dia, x.tipo === "copa" && {color: escuro ? "#f2c200" : "#8a5a00"}]}>{x.dt.getDate()}</T>
      </View>
      <View style={estilos.jg}>
        <T tam={12.5} muted style={{lineHeight: 18}}>{x.rot}{x.dupla ? <> · <T tam={12} peso={700} cor={c.copa}>2 jogos na semana</T></> : null}</T>
        {adv ? (
          <View style={estilos.quem}>
            <Camisa s={adv} tam={18} />
            <T peso={600} numberOfLines={1} style={{flexShrink: 1}}>{nomeC(adv)}</T>
            <T tam={12.5} peso={600} muted>{onde}</T>
          </View>
        ) : <T tam={12.5} peso={600} muted style={{lineHeight: 18}}>adversário a definir{x.neutro ? ` · ${FINAL_COPA[0]}` : ""}</T>}
      </View>
      {rs ? (
        <View style={[estilos.rs, {backgroundColor: fundoRes}]}>
          <T num cor={corRes} style={estilos.placar} maxFontSizeMultiplier={MAX}>{rs.gp}×{rs.gc}</T>
          {rs.pen ? <T num cor={corRes} style={estilos.pen} maxFontSizeMultiplier={MAX}>pên. {rs.pen}</T> : null}
        </View>
      ) : <T tam={12.5} peso={600} muted maxFontSizeMultiplier={MAX}>{prox ? "próximo jogo" : ""}</T>}
    </View>
  );
}

const estilos = StyleSheet.create({
  p: {lineHeight: 20},
  fichas: {flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6},
  ficha: {paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999},
  mes: {marginTop: 18, marginHorizontal: 2, fontFamily: titulo(800), fontSize: 19, lineHeight: 21, letterSpacing: 0.2, color: FIXAS.giz},
  gr: {marginTop: 14, paddingHorizontal: 0, paddingTop: 2, paddingBottom: 6, overflow: "hidden"},
  li: {flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, paddingHorizontal: 12},
  dt: {width: 50, alignItems: "center"},
  dia: {fontFamily: titulo(800), fontSize: 22, lineHeight: 24},
  jg: {flex: 1, minWidth: 0, gap: 2},
  quem: {flexDirection: "row", alignItems: "center", gap: 6, minHeight: 24},
  rs: {paddingVertical: 5, paddingHorizontal: 8, borderRadius: 8, alignItems: "center"},
  placar: {fontFamily: titulo(800), fontSize: 18, lineHeight: 19},
  pen: {fontFamily: titulo(800), fontSize: 11, lineHeight: 12}
});
