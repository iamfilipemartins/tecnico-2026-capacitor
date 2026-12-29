// Lances do jogo em duas colunas (mandante | visitante), embaixo do placar: gols com a assistência, cartões, lesões,
// trocas, goleiro improvisado e pênalti perdido. Serve ao fim da rodada e ao jogo ao vivo (fase 4).
// Versão web: eventos() em render.js e .ev2 em 03-partida.css e 07-jogo.css
import type {ReactNode} from "react";
import {Pressable, StyleSheet, Text, View} from "react-native";
import type {LanceRever} from "@jogo/motor/rever";
import type {Jogo, Lado, TipoEvento} from "@jogo/motor/tipos";
import {T, comAlfa} from "../../componentes";
import {texto, useCores, useTinta} from "../../tema";
import {Cartaozinho} from "./Marcas";
import {nomeLance, type JogoBase} from "./logica";
import {useLinhasGuardadas} from "../../linhas";

const MARCA: Record<TipoEvento, string> = {gol: "⚽", am: "", vm: "", les: "✚", sub: "⇄", gk: "🧤", pp: "❌"};
const TIPO: Record<TipoEvento, string> = {gol: "gol", am: "cartão amarelo", vm: "cartão vermelho", les: "lesão", sub: "substituição", gk: "goleiro improvisado", pp: "pênalti perdido"};
interface Linha { k: number; t: TipoEvento; m: number; nome: ReactNode; nota: ReactNode; leitura: string }

/** cada lance com o nome e a observação embaixo (na troca: quem entrou e, embaixo, quem saiu) */
function linhas(G: Jogo, j: JogoBase, cor: {win: string; loss: string; muted: string; line: string}): Record<Lado, Linha[]> {
  const n = {h: 11, a: 11};
  const semTroca = (l: Lado) => new Set((j.L?.[l]?.fora || []).filter(x => x[1] === "les").map(x => x[0]));
  const st = {h: semTroca("h"), a: semTroca("a")}, col: Record<Lado, Linha[]> = {h: [], a: []};
  j.ev.forEach(([m, t, id, l, seg, tg], k) => {
    const p = G.P[id];
    let nome: ReactNode = nomeLance(p), nota: ReactNode = null, txt = "";
    if (t === "vm") { n[l]--; txt = `${seg ? "2º amarelo · " : ""}time com ${n[l]}`; }
    if (t === "les") { const sf = seg ? `fora por ${seg} semana${seg > 1 ? "s" : ""}` : ""; if (st[l].has(id)) { n[l]--; txt = `${sf ? sf + " · " : ""}sem troca · time com ${n[l]}`; } else txt = sf; }
    if (t === "gk") txt = `${p.pos} vai para o gol`;
    if (t === "pp") txt = `pênalti perdido${tg === "def" && seg != null && G.P[seg] ? ` · defesa de ${nomeLance(G.P[seg])}` : ""}`;
    if (t === "gol" && tg) txt = tg === "pen" ? "de pênalti" : "de falta";
    else if (t === "gol" && seg != null && G.P[seg]) { txt = `assistência de ${G.P[seg].n}`; nota = <><Text accessibilityLabel="assistência">👟</Text> {nomeLance(G.P[seg])}</>; }
    if (t === "sub") {
      const s = G.P[seg!], troca = s.s !== p.s;
      nome = <><Text style={[estilos.seta, {color: cor.win}]}>{"↑\u2002"}</Text>{nomeLance(p)}</>;
      nota = <><Text style={[estilos.seta, {color: cor.loss}]}>{"↓\u2002"}</Text>{nomeLance(s)}{troca ? <>{" "}<Text style={[estilos.pc, {backgroundColor: cor.line, color: cor.muted}]}>{`\u00a0${s.pos}→${p.pos}\u00a0`}</Text></> : null}</>;
      txt = `entrou ${p.n}, saiu ${s.n}${troca ? `, ${s.pos} para ${p.pos}` : ""}`;
    }
    if (txt && !nota) nota = txt;
    col[l].push({k, t, m, nome, nota, leitura: `${m}', ${TIPO[t]}: ${t === "sub" ? txt : p.n + (txt ? `, ${txt}` : "")}`});
  });
  return col;
}

/** rever: os lances que se abrem com um toque (só no jogo terminado); aoRever recebe a posição do lance nessa lista */
export function Eventos({G, j, rever, aoRever}: {G: Jogo; j: JogoBase; rever?: LanceRever[]; aoRever?: (k: number) => void}) {
  const c = useCores(), t = useTinta(), guarda = useLinhasGuardadas();  // ao vivo, os lances que já estavam não redesenham
  if (!j.ev.length) return <T v="peq" tam={15} muted style={estilos.nada}>Sem gols nem cartões.</T>;
  const col = linhas(G, j, {win: c.win, loss: c.loss, muted: t.muted, line: t.line}), fio = comAlfa(t.line, 0.6);
  const coluna = (l: Lado) => (
    <View style={[estilos.ul, l === "a" && {borderLeftWidth: 1, borderLeftColor: t.line}]}>
      {col[l].length ? col[l].map((x, i) => {
        const ver = rever?.findIndex(r => r.i === x.k && r.tipo !== "pen") ?? -1;
        const mk = <View style={estilos.mk}>{x.t === "am" || x.t === "vm" ? <Cartaozinho cor={x.t} style={{marginTop: 3}} /> : <Text maxFontSizeMultiplier={1.3} style={[estilos.mkTxt, {color: t.muted}]}>{MARCA[x.t]}</Text>}</View>;
        const mi = <Text maxFontSizeMultiplier={1.3} style={[estilos.m, {color: t.muted}, l === "a" && {textAlign: "right"}]}>{x.m}'</Text>;
        const nm = (
          <View style={estilos.nm}>
            <Text maxFontSizeMultiplier={1.3} style={[estilos.nmTxt, {color: t.ink}, x.t === "gol" && {fontFamily: texto(700)}, l === "a" && {textAlign: "right"}]} numberOfLines={1}>{x.nome}{ver < 0 ? null : <Text style={[estilos.ver, {color: c.win}]}>{"\u2002▶"}</Text>}</Text>
            {x.nota ? <Text maxFontSizeMultiplier={1.3} style={[estilos.nota, {color: x.t === "sub" ? t.ink : t.muted}, l === "a" && {textAlign: "right"}]}>{x.nota}</Text> : null}
          </View>
        );
        const dentro = l === "h" ? <>{mk}{mi}{nm}</> : <>{nm}{mi}{mk}</>;
        if (ver >= 0) return (
          <Pressable key={x.k} testID={`rever-${ver}`} accessibilityRole="button" accessibilityLabel={`Rever: ${x.leitura}`} onPress={() => aoRever?.(ver)}
            style={({pressed}) => [estilos.li, estilos.toca, i > 0 && {borderTopWidth: 1, borderTopColor: fio}, pressed && {backgroundColor: fio}]}>{dentro}</Pressable>
        );
        return guarda(`${x.k}`, [x.leitura, l, i > 0, t.ink, t.muted, t.line, c], (
          <View key={x.k} accessible accessibilityLabel={x.leitura} style={[estilos.li, i > 0 && {borderTopWidth: 1, borderTopColor: fio}]}>
            {dentro}
          </View>
        ));
      }) : <View style={estilos.vazio}><T v="peq" tam={14} muted>—</T></View>}
    </View>
  );
  return <View style={[estilos.ev2, {borderTopColor: t.line}]}>{coluna("h")}{coluna("a")}</View>;
}
const estilos = StyleSheet.create({
  nada: {paddingVertical: 10, paddingHorizontal: 14},
  ev2: {flexDirection: "row", borderTopWidth: 1},
  ul: {flex: 1, minWidth: 0, paddingVertical: 2},
  li: {flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 6, paddingHorizontal: 10},
  toca: {minHeight: 44},
  ver: {fontFamily: texto(400), fontSize: 9},
  mk: {width: 16, alignItems: "center"},
  mkTxt: {fontSize: 13.5, lineHeight: 17.5, textAlign: "center"},
  m: {width: 27, fontFamily: texto(400), fontSize: 12, lineHeight: 17.5, fontVariant: ["tabular-nums"]},
  nm: {flex: 1, minWidth: 0},
  nmTxt: {fontFamily: texto(400), fontSize: 13.5, lineHeight: 17.5},
  nota: {fontFamily: texto(400), fontSize: 12, lineHeight: 15.5, marginTop: 1},
  seta: {fontFamily: texto(700)},
  pc: {fontFamily: texto(600), fontSize: 10.5, borderRadius: 4},
  vazio: {height: 34, justifyContent: "center", paddingHorizontal: 10}
});
