// Escalações dos dois times lado a lado (mandante à esquerda, visitante espelhado): titulares, quem entrou, gols,
// cartões, lesões, trocas, a nota de cada um (o craque com a estrela) e, no jogo ao vivo, o fôlego.
// Versão web: escalacoesHTML em resumos.js e .times/.time em 03-partida.css e 07-jogo.css
import {StyleSheet, Text, View} from "react-native";
import {nomeC} from "@jogo/motor/texto";
import type {Id, Jogo, Lado, PorId} from "@jogo/motor/tipos";
import {Pos} from "../../componentes";
import {SOMBRA, SuperficieCtx, texto, titulo, useCores} from "../../tema";
import {Cartaozinho, Nota, Sw, notaTxt} from "./Marcas";
import {craqueDe, nomeLance, type JogoBase} from "./logica";
import {useLinhasGuardadas} from "../../linhas";

const ORDEM = {G: 0, D: 1, M: 2, A: 3};

function Time({G, j, nt, l, cq}: {G: Jogo; j: JogoBase; nt?: PorId<number>; l: Lado; cq: Id | null}) {
  const c = useCores(), ev = j.ev, L = j.L![l], dir = l === "a", guarda = useLinhasGuardadas();  // ao vivo, só redesenha quem mudou
  // quem foi improvisado no gol aparece entre os goleiros, como G (com a posição de origem embaixo)
  const imp = new Map(ev.filter(e => e[1] === "gk" && e[3] === l).map(e => [e[2], e[0]])), pos = (id: Id) => imp.has(id) ? "G" : G.P[id].s;
  const s = l === "h" ? j.h : j.a, ini = [...L.ini].sort((x, y) => ORDEM[pos(x)] - ORDEM[pos(y)] || +imp.has(x) - +imp.has(y));
  const entrou = ev.filter(e => e[1] === "sub" && e[3] === l);
  const linha = (id: Id, ent?: number) => {
    const p = G.P[id], saiu = ev.some(e => (e[1] === "sub" && e[4] === id) || (e[1] === "vm" && e[2] === id));
    const g = ev.filter(e => e[1] === "gol" && e[2] === id).length, am = ev.some(e => e[1] === "am" && e[2] === id), vm = ev.some(e => e[1] === "vm" && e[2] === id);
    const les = ev.some(e => e[1] === "les" && e[2] === id), pp = ev.some(e => e[1] === "pp" && e[2] === id), sai = ev.some(e => e[1] === "sub" && e[4] === id);
    const fol = L.en && L.on?.includes(id) && p.s !== "G" && !imp.has(id) ? Math.round(L.en[id] ?? 100) : null;
    const nota = nt?.[id], craque = cq === id;
    // as marcas: entrou, no gol, gols, cartões, lesão, pênalti perdido, saiu
    const mk = [
      ent != null ? <Text maxFontSizeMultiplier={1.3} key="up" style={[estilos.seta, {color: c.win}]}>↑</Text> : null,
      imp.has(id) ? <Text maxFontSizeMultiplier={1.3} key="gk" style={estilos.mkTxt}>🧤</Text> : null,
      g ? <Text maxFontSizeMultiplier={1.3} key="gol" style={[estilos.mkTxt, {color: c.muted}]}>⚽{g > 1 ? "×" + g : ""}</Text> : null,
      am ? <Cartaozinho key="am" cor="am" larg={7} alt={10} /> : null,
      vm ? <Cartaozinho key="vm" cor="vm" larg={7} alt={10} /> : null,
      les ? <Text maxFontSizeMultiplier={1.3} key="les" style={[estilos.mkTxt, {color: c.muted}]}>✚</Text> : null,
      pp ? <Text maxFontSizeMultiplier={1.3} key="pp" style={estilos.mkTxt}>❌</Text> : null,
      sai ? <Text maxFontSizeMultiplier={1.3} key="dn" style={[estilos.seta, {color: c.loss}]}>↓</Text> : null
    ].filter(Boolean);
    const leitura = [`${imp.has(id) ? "G" : p.pos} ${p.n}`, nota != null ? `${craque ? "craque do jogo, " : ""}nota ${notaTxt(nota)}` : `força ${p.f}`,
      ent != null ? `entrou aos ${ent}'` : "", imp.has(id) ? `no gol desde ${imp.get(id)}'` : "", g ? (g > 1 ? `${g} gols` : "gol") : "", am ? "amarelo" : "", vm ? "vermelho" : "",
      les ? "lesão" : "", pp ? "pênalti perdido" : "", sai ? "saiu" : "", fol != null ? `fôlego ${fol}%` : ""].filter(Boolean).join(", ");
    const ps = <Pos p={p} noGol={imp.has(id)} peq />;
    const nm = (
      <View style={[estilos.nm, dir && {alignItems: "flex-end"}]}>
        <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[estilos.n, {color: saiu ? c.muted : c.ink}, saiu && estilos.riscado]}>{nomeLance(p)}</Text>
        {fol != null || mk.length ? (
          <View style={[estilos.l2, dir && {flexDirection: "row-reverse"}]}>
            {fol != null ? (
              <View style={[estilos.fol, {backgroundColor: c.line}]}>
                <View style={{width: `${fol}%`, height: "100%", backgroundColor: fol >= 70 ? c.win : fol >= 50 ? "#e0b000" : c.loss}} />
              </View>
            ) : null}
            {mk.length ? <View style={[estilos.mk, dir && {flexDirection: "row-reverse"}]}>{mk}</View> : null}
          </View>
        ) : null}
      </View>
    );
    const f = <View style={[estilos.f, nota == null && {alignItems: dir ? "flex-start" : "flex-end"}]}>{nota != null ? <Nota n={nota} craque={craque} larg={34} alt={21} tam={12} /> : <Text maxFontSizeMultiplier={1.3} style={[estilos.forca, {color: c.muted}]}>{p.f}</Text>}</View>;
    return guarda(`${id}:${ent ?? ""}`, [p, saiu, g, am, vm, les, pp, sai, fol, nota, craque, imp.get(id), ent, l, c], (
      <View key={id} accessible accessibilityLabel={leitura} style={[estilos.li, {borderBottomColor: c.line}, ent != null && {backgroundColor: c.sel}]}>
        {dir ? <>{f}{nm}{ps}</> : <>{ps}{nm}{f}</>}
      </View>
    ));
  };
  return (
    <View style={[estilos.time, dir ? [estilos.timeA, {borderLeftColor: c.line}] : null]}>
      <View style={[estilos.h3, dir && {flexDirection: "row-reverse"}]} accessible accessibilityRole="header" aria-level={3} accessibilityLabel={nomeC(s)}>
        <Sw s={s} h={j.h} a={j.a} />
        <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[estilos.h3Txt, {color: c.ink}]}>{nomeC(s)}</Text>
      </View>
      {ini.map(id => linha(id))}
      {entrou.length ? <>
        <View style={[estilos.bx, dir && {alignItems: "flex-end"}]}><Text maxFontSizeMultiplier={1.3} style={[estilos.bxTxt, {color: c.muted}]}>Entraram</Text></View>
        {entrou.map(e => linha(e[2], e[0]))}
      </> : null}
    </View>
  );
}

/** nt: a nota de cada um (no fim do jogo) */
// as duas colunas têm linhas de altura fixa, alinhadas lado a lado: as letras crescem até 1,3x com a fonte do sistema
export function Escalacoes({G, j, nt}: {G: Jogo; j: JogoBase; nt?: PorId<number>}) {
  const c = useCores(); if (!j.L) return null;
  const cq = craqueDe(j, nt)?.[0] ?? null;
  return (
    <SuperficieCtx.Provider value="sumula">
      <View style={[estilos.times, SOMBRA, {backgroundColor: c.bg}]}>
        <Time G={G} j={j} nt={nt} l="h" cq={cq} />
        <Time G={G} j={j} nt={nt} l="a" cq={cq} />
      </View>
    </SuperficieCtx.Provider>
  );
}
const estilos = StyleSheet.create({
  times: {flexDirection: "row", borderRadius: 18, paddingTop: 10, paddingHorizontal: 10, paddingBottom: 6},
  time: {flex: 1, minWidth: 0, paddingRight: 8},
  timeA: {borderLeftWidth: 1, paddingRight: 0, paddingLeft: 8},
  h3: {flexDirection: "row", alignItems: "center", gap: 6, height: 30, marginBottom: 2},
  h3Txt: {fontFamily: titulo(800), fontSize: 16, flexShrink: 1},
  li: {flexDirection: "row", alignItems: "center", gap: 6, height: 44, borderBottomWidth: 1},
  nm: {flex: 1, minWidth: 0, justifyContent: "center", gap: 2},
  n: {fontFamily: texto(400), fontSize: 13.5, lineHeight: 17.5},
  riscado: {textDecorationLine: "line-through"},
  l2: {flexDirection: "row", alignItems: "center", gap: 4, height: 12, overflow: "hidden"},
  fol: {width: 38, height: 3, borderRadius: 2, overflow: "hidden"},
  mk: {flexDirection: "row", alignItems: "center", gap: 3},
  mkTxt: {fontSize: 10.5, lineHeight: 12},
  seta: {fontFamily: texto(800), fontSize: 10.5, lineHeight: 12},
  f: {width: 38, alignItems: "center"},
  forca: {fontFamily: texto(700), fontSize: 13, fontVariant: ["tabular-nums"]},
  bx: {height: 26, justifyContent: "flex-end", paddingBottom: 3},
  bxTxt: {fontFamily: texto(700), fontSize: 12}
});
