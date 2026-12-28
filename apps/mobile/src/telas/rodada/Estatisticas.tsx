// Embaixo do placar: as estatísticas do jogo (posse, finalizações, no alvo, chances claras, pênaltis e cartões), o público
// e a renda, e o craque do jogo. Versão web: estatHTML e craqueHTML em resumos.js, pubHTML em painel.js, .stt/.bilh/.cqb
// em 07-jogo.css
import type {ReactNode} from "react";
import {StyleSheet, Text, View} from "react-native";
import {ESTADIOS, FINAL_COPA} from "@dados";
import {virg1} from "@jogo/motor/engine/propostas";
import {artC} from "@jogo/motor/engine/pretemporada";
import {nomeC} from "@jogo/motor/texto";
import type {Estatisticas as Estat, Jogo, PorId} from "@jogo/motor/tipos";
import {Camisa, CamisaGoleiro, Pos, T} from "../../componentes";
import {texto, titulo, useCores, useTinta} from "../../tema";
import {Cartaozinho, corNota, notaTxt} from "./Marcas";
import {MOT_PUB, craqueDe, feitosCraque, ladoDe, mil, type JogoBase} from "./logica";

/** barra fina de porcentagem (posse, ocupação do estádio) */
function Barra({p, rotulo}: {p: number; rotulo?: string}) {
  const c = useCores(), t = useTinta();
  return (
    <View accessible={!!rotulo} accessibilityRole={rotulo ? "image" : undefined} accessibilityLabel={rotulo} style={[estilos.pb, {backgroundColor: t.line}]}>
      <View style={{width: `${p}%`, height: "100%", backgroundColor: c.pitch}} />
    </View>
  );
}
/** uma linha: mandante | rótulo | visitante (lida como uma frase: fala) */
function Linha({rot, a, b, rc, fala}: {rot: string; a: ReactNode; b: ReactNode; rc?: boolean; fala: string}) {
  const t = useTinta(), lado = (x: ReactNode, dir?: boolean) => <View style={[estilos.ld, dir && {alignItems: "flex-end"}]}>{typeof x === "string" || typeof x === "number" ? <Text style={[estilos.b, {color: rc ? t.muted : t.ink}, rc && estilos.bRc]}>{x}</Text> : x}</View>;
  return (
    <View style={[estilos.sl, rc && estilos.slRc]} accessible accessibilityLabel={fala}>
      {lado(a)}<Text style={[estilos.rot, {color: t.muted}, rc && {fontSize: 12.5}]}>{rot}</Text>{lado(b, true)}
    </View>
  );
}

/** estatísticas do jogo (mandante à esquerda); ao vivo, a posse dos últimos 10 minutos */
export function Estatisticas({j, vivo}: {j: JogoBase & {st?: Estat}; vivo?: boolean}) {
  const t = useTinta(), S = j.st; if (!S) return null;
  const tot = S.h.pos + S.a.pos, ph = tot ? Math.round(100 * S.h.pos / tot) : 50, pr = S.pr != null ? Math.round(100 * S.pr) : null;
  const cart = (l: "h" | "a", tipo: "am" | "vm") => j.ev.filter(e => e[3] === l && e[1] === tipo).length;
  const nh = nomeC(j.h), na = nomeC(j.a), fala = (rot: string, a: string | number, b: string | number) => `${rot}: ${nh} ${a}, ${na} ${b}`;
  const cartTxt = (l: "h" | "a") => `${cart(l, "am")} amarelos e ${cart(l, "vm")} vermelhos`;
  const cartoes = (l: "h" | "a") => (
    <View style={estilos.cart}>
      <Text style={[estilos.b, {color: t.ink}]}>{cart(l, "am")}</Text><Cartaozinho cor="am" larg={8} alt={11} style={estilos.cartIc} />
      <Text style={[estilos.b, {color: t.ink}]}> {cart(l, "vm")}</Text><Cartaozinho cor="vm" larg={8} alt={11} style={estilos.cartIc} />
    </View>
  );
  return (
    <View style={[estilos.stt, {borderTopColor: t.line}]} accessibilityLabel="Estatísticas da partida">
      <Linha rot="Posse de bola" a={ph + "%"} b={100 - ph + "%"} fala={fala("Posse de bola", ph + "%", 100 - ph + "%")} />
      <Barra p={ph} />
      {vivo && pr != null ? <Linha rc rot="últimos 10 minutos" a={pr + "%"} b={100 - pr + "%"} fala={fala("Posse nos últimos 10 minutos", pr + "%", 100 - pr + "%")} /> : null}
      <Linha rot="Finalizações" a={S.h.fin} b={S.a.fin} fala={fala("Finalizações", S.h.fin, S.a.fin)} />
      <Linha rot="No alvo" a={S.h.alvo} b={S.a.alvo} fala={fala("No alvo", S.h.alvo, S.a.alvo)} />
      <Linha rot="Chances claras" a={S.h.ch} b={S.a.ch} fala={fala("Chances claras", S.h.ch, S.a.ch)} />
      {S.h.pen + S.a.pen ? <Linha rot="Pênaltis" a={S.h.pen} b={S.a.pen} fala={fala("Pênaltis", S.h.pen, S.a.pen)} /> : null}
      <Linha rot="Cartões" a={cartoes("h")} b={cartoes("a")} fala={fala("Cartões", cartTxt("h"), cartTxt("a"))} />
    </View>
  );
}

/** público e renda no fim do jogo: os dois números, a ocupação do estádio e o estádio */
export function Publico({j}: {j: JogoBase & {pu?: number; cp?: number; rd?: number; mt?: string; cl?: string; neutro?: number}}) {
  const t = useTinta(); if (!j.pu) return null;
  const oc = j.cp ? Math.min(100, Math.round(j.pu / j.cp * 100)) : null, rd = j.rd ?? 0;
  const porque = [j.cl ? "clássico" : "", MOT_PUB[j.mt ?? ""] || ""].filter(Boolean).join(" · ");
  const un = (x: string, antes?: boolean) => <Text style={[estilos.un, {color: t.muted}, antes ? {marginRight: 3} : {marginLeft: 3}]}>{x}</Text>;
  const renda = <View style={estilos.renda}>{un("R$", true)}<Text style={[estilos.grande, {color: t.ink}]}>{rd >= 0.95 ? virg1(rd) : Math.round(rd * 1000)}</Text>{un(rd >= 0.95 ? "mi" : "mil")}</View>;
  const rotRenda = `Renda${j.neutro ? " (dividida)" : ` ${artC(j.h).split(" ")[0] === "a" ? "da" : "do"} ${nomeC(j.h)}`}`;
  return (
    <View style={[estilos.stt, estilos.bilh, {borderTopColor: t.line}]}>
      <View style={estilos.bilhL}>
        <View accessible accessibilityLabel={`Público: ${mil(j.pu)}`}>
          <Text style={[estilos.peq, {color: t.muted}]}>Público</Text>
          <Text style={[estilos.grande, {color: t.ink}]}>{mil(j.pu)}</Text>
        </View>
        <View accessible accessibilityLabel={`${rotRenda}: ${rd >= 0.95 ? `R$ ${virg1(rd)} mi` : `R$ ${Math.round(rd * 1000)} mil`}`} style={{alignItems: "flex-end", flexShrink: 1}}>
          <Text style={[estilos.peq, {color: t.muted, textAlign: "right"}]}>{rotRenda}</Text>
          {renda}
        </View>
      </View>
      {oc != null ? <View style={{marginTop: 8}}><Barra p={oc} rotulo={`${oc}% de ${mil(j.cp!)} lugares${porque ? ` · ${porque}` : ""}`} /></View> : null}
      <T v="peq" tam={13.5} muted style={{marginTop: 6}}>{j.neutro ? `${FINAL_COPA[0]}, ${FINAL_COPA[2]}` : ESTADIOS[j.h]?.[0] || ""}</T>
    </View>
  );
}

/** craque do jogo: camisa do clube (a de goleiro, se for o caso), nome, posição, nota em destaque e o que fez na partida */
export function Craque({G, j}: {G: Jogo; j: JogoBase & {nt?: PorId<number>; df?: PorId<number>}}) {
  const c = useCores(), t = useTinta(), cq = craqueDe(j, j.nt); if (!cq) return null;
  const [id, nota] = cq, p = G.P[id], clube = ladoDe(j, id) === "h" ? j.h : j.a, itens = feitosCraque(G, j, id);
  const [fundo, tinta] = corNota(nota);
  return (
    <View style={[estilos.stt, estilos.cqb, {borderTopColor: t.line}]}>
      <Text style={[estilos.peq, {color: t.muted, marginBottom: 8}]}>Craque do jogo</Text>
      <View style={estilos.cqr} accessible accessibilityLabel={`Craque do jogo: ${p.n}, ${p.pos}, ${nomeC(clube)}, nota ${notaTxt(nota)}`}>
        {p.s === "G" ? <CamisaGoleiro s={clube} tam={44} numero={p.cam} /> : <Camisa s={clube} tam={44} h={j.h} a={j.a} numero={p.cam} />}
        <View style={estilos.cqn}>
          <Text style={[estilos.cqNome, {color: t.ink}]}>{p.n}</Text>
          <View style={estilos.cqSub}><Pos p={p} /><Text style={[estilos.cqClube, {color: t.muted}]} numberOfLines={1}>{nomeC(clube)}</Text></View>
        </View>
        <View style={[estilos.cqnt, {backgroundColor: fundo}]}>
          <Text style={{color: tinta, fontSize: 14}}>★</Text>
          <Text style={[estilos.cqntTxt, {color: tinta}]}>{notaTxt(nota)}</Text>
        </View>
      </View>
      {itens.length ? (
        <View style={estilos.cqs}>
          {itens.map(([ic, tx]) => (
            <View key={tx} style={[estilos.chip, {backgroundColor: c.panel}]}>
              {ic ? <Text style={{fontSize: 13.5}} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>{ic}</Text> : null}
              <Text style={[estilos.chipTxt, {color: t.ink}]}>{tx}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  stt: {paddingTop: 6, paddingHorizontal: 14, paddingBottom: 10, borderTopWidth: 1},
  sl: {flexDirection: "row", alignItems: "center", minHeight: 30},
  slRc: {minHeight: 22, marginTop: -2, marginBottom: 4},
  ld: {width: 70},
  rot: {flex: 1, textAlign: "center", fontFamily: texto(400), fontSize: 14},
  b: {fontFamily: texto(700), fontSize: 15, fontVariant: ["tabular-nums"]},
  bRc: {fontSize: 13, fontFamily: texto(600)},
  cart: {flexDirection: "row", alignItems: "center"},
  cartIc: {marginLeft: 2},
  pb: {height: 6, borderRadius: 3, overflow: "hidden", marginBottom: 6},
  bilh: {paddingTop: 10},
  bilhL: {flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 12},
  peq: {fontFamily: texto(600), fontSize: 12.5, lineHeight: 19, marginBottom: 3},
  grande: {fontFamily: titulo(800), fontSize: 28, lineHeight: 30, fontVariant: ["tabular-nums"]},
  un: {fontFamily: texto(600), fontSize: 13},
  renda: {flexDirection: "row", alignItems: "baseline"},
  cqb: {paddingTop: 10, paddingBottom: 14},
  cqr: {flexDirection: "row", alignItems: "center", gap: 12},
  cqn: {flex: 1, minWidth: 0, gap: 4},
  cqNome: {fontFamily: titulo(800), fontSize: 23, lineHeight: 24},
  cqSub: {flexDirection: "row", alignItems: "center", gap: 6},
  cqClube: {fontFamily: texto(400), fontSize: 13.5, flexShrink: 1},
  cqnt: {flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, minWidth: 64, height: 36, paddingHorizontal: 10, borderRadius: 10},
  cqntTxt: {fontFamily: texto(700), fontSize: 19, fontVariant: ["tabular-nums"]},
  cqs: {flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12},
  chip: {flexDirection: "row", alignItems: "center", gap: 5, minHeight: 28, paddingHorizontal: 10, borderRadius: 999},
  chipTxt: {fontFamily: texto(600), fontSize: 13.5}
});
