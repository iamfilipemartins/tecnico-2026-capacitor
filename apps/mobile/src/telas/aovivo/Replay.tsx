// Replay do gol no app (e das grandes chances perdidas, dos pênaltis perdidos e das cobranças da disputa): a cena que o
// motor escreve (@jogo/motor/replay: quem está em cena, por onde cada um passa e o caminho da bola), entre o narrador e o
// placar enquanto dura a comemoração. Em 3D (Replay3D.tsx); no aparelho que não consegue, como aqui embaixo: a metade do
// campo vista de cima, em que o seu time ataca
// para cima (como na prancheta da escalação); o gol do adversário, para baixo. O campo é um SVG parado; as camisas, a
// bola e a câmera são vistas movidas por um valor só (o tempo da cena, de 0 a 1), no driver nativo. Um toque pula.
// Versão web: replay.js e replayNaTela em painel.js, .rep em 07-jogo.css
import {memo, useEffect, useMemo, useRef, useState} from "react";
import {Animated, Easing, Platform, Pressable, StyleSheet, Text, View} from "react-native";
import Svg, {Circle, ClipPath, Defs, Ellipse, G as Grupo, Path, RadialGradient, Rect, Stop} from "react-native-svg";
import {cenaNaTela, emSuspense, tempoDaCena, type Festa} from "@jogo/motor/aovivo";
import {corPeito, desenhoCamisa, escurecer, nomeCurto} from "@jogo/motor/consultas";
import {artC, doC} from "@jogo/motor/engine/pretemporada";
import {ladoDe} from "@jogo/motor/engine/rodada";
import {comoDoGol} from "@jogo/motor/narrador";
import {BOLA, CAMPO, DESENHO, alturaNoDesenho, cameraCena, estufaCena, inicioDaCena, origemCena, pontoCena, redeCena, type AtorCena} from "@jogo/motor/replay";
import {nomeC, txt} from "@jogo/motor/texto";
import type {Jogo, Partida} from "@jogo/motor/tipos";
import {Camisa} from "../../componentes";
import {texto, titulo, useCores} from "../../tema";
import {vv} from "./estado";
import {pularReplay} from "./relogio";
import {Quadro3D, tem3D} from "./Replay3D";
import {PARADAS} from "./paradas";

type Rep = NonNullable<Festa["rep"]>;
// o que aparece na cena quando a jogada se resolve
const GRITOS = {gol: "GOOOL!", def: "DEFENDEU!", trave: "NA TRAVE!", fora: "PRA FORA!", linha: "TIROU!"} as const;
const CAM = "M8.6 2.5 2 6.3l2.3 4.6 2.4-1.2v11.8h10.6V9.7l2.4 1.2L22 6.3l-6.6-3.8Q12 4.7 8.6 2.5Z";
const MANGAS = "M2 6.3 4.3 10.9 6.7 9.7V3.6ZM22 6.3l-2.3 4.6-2.4-1.2V3.6Z";
/** o contorno das camisas no gramado (também no campinho ao vivo) */
export const TRACO = "rgba(0,0,0,.45)";
const {esc: ESC, larg: LARG, alt: ALT} = DESENHO, FUNDO = CAMPO.fundo, nativo = Platform.OS !== "web";
// as linhas da metade do campo (nas medidas do motor: 0 a 100 de largura, a linha do gol em 0) e a rede atrás do gol
const LINHAS = `M0 0H100V${FUNDO}H0ZM20.35 0V24.26H79.65V0M36.53 0V8.09H63.47V0M39.24 24.26A13.46 13.46 0 0 0 60.76 24.26M36.54 ${FUNDO}A13.46 13.46 0 0 1 63.46 ${FUNDO}M0 1.5A1.5 1.5 0 0 0 1.5 0M98.5 0A1.5 1.5 0 0 0 100 1.5`;
const FD = -CAMPO.rede, REDE = Array.from({length: 8}, (_, i) => `M${(45.82 + i * 1.2).toFixed(2)} ${FD}V0`).join("") + [1, 2, 3].map(k => `M44.62 ${(FD * k / 4).toFixed(2)}H55.38`).join("");
const PathAnimado = Animated.createAnimatedComponent(Path);

/** camisa lisa nas cores dadas (o visitante de camisa trocada) ou a de goleiro (faixa no peito); também no campinho ao vivo */
export const CamisaCores = memo(function CamisaCores({tam, corpo, mangas, gola, faixa}: {tam: number; corpo: string; mangas: string; gola: string; faixa?: boolean}) {
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24" accessible={false}>
      <Path d={CAM} fill={corpo} />
      <Path d={MANGAS} fill={mangas} />
      {faixa ? <Path d="M6.7 12h10.6v2.2H6.7Z" fill={mangas} /> : null}
      <Path d="M8.6 2.5Q12 4.7 15.4 2.5" fill="none" stroke={gola} strokeWidth={1.6} />
      <Path d={CAM} fill="none" stroke={TRACO} strokeWidth={0.9} />
    </Svg>
  );
});

// a bola: o desenho do motor (BOLA), como na versão web (bolaSVG em replay.js). Um id por bola (na versão web do app, todos
// os SVG ficam na mesma página)
let nBola = 0;
/** a bola num quadrado de tam pontos: branca, mais clara em cima à esquerda, com os gomos pretos e as costuras, a sombra na
 *  borda, um brilho e a borda preta fina, quase imperceptível; também no campinho ao vivo */
export const BolaDesenho = memo(function BolaDesenho({tam}: {tam: number}) {
  const [id] = useState(() => "bola" + (++nBola)), r = DESENHO.bola;
  return (
    <Svg width={tam} height={tam} viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`} accessible={false}>
      <Defs>
        <ClipPath id={`${id}c`}><Circle cx={0} cy={0} r={r} /></ClipPath>
        <RadialGradient id={`${id}l`} cx="36%" cy="30%" r="80%">
          <Stop offset="0" stopColor="#fff" /><Stop offset="0.55" stopColor="#f3f5f4" /><Stop offset="1" stopColor="#c8cfcc" />
        </RadialGradient>
        <RadialGradient id={`${id}s`} cx="36%" cy="30%" r="85%">
          <Stop offset="0.5" stopColor="#000" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.28} />
        </RadialGradient>
      </Defs>
      <Circle cx={0} cy={0} r={r} fill={`url(#${id}l)`} />
      <Grupo clipPath={`url(#${id}c)`}>
        <Path d={BOLA.gomos} fill="#1c1c1c" />
        <Path d={BOLA.costuras} fill="none" stroke="#1c1c1c" strokeWidth={0.07} />
        <Path d={BOLA.beiras} fill="none" stroke="#a7aeab" strokeWidth={0.05} />
      </Grupo>
      <Circle cx={0} cy={0} r={r} fill={`url(#${id}s)`} />
      <Ellipse cx={-0.66} cy={-0.74} rx={0.27} ry={0.15} transform="rotate(-42 -0.66 -0.74)" fill="#fff" opacity={0.8} />
      <Circle cx={0} cy={0} r={r} fill="none" stroke="#000" strokeOpacity={0.45} strokeWidth={0.08} />
    </Svg>
  );
});

/** os quadros [t, valor] como o Animated quer: tempos sempre crescentes, de 0 a 1 (o valor pode ser um texto com os
 *  mesmos números nos mesmos lugares, como o caminho de um Path) */
function faixaDe<V extends number | string>(t: Animated.Value, q: (readonly [number, V])[]) {
  const ts: number[] = [], vs: V[] = [];
  for (const [a, v] of q) { if (ts.length && a <= ts[ts.length - 1] + 1e-5) continue; ts.push(a); vs.push(v); }
  if (ts[0] > 0) { ts.unshift(0); vs.unshift(vs[0]); }
  if (ts[ts.length - 1] < 1) { ts.push(1); vs.push(vs[vs.length - 1]); }
  return t.interpolate<V>({inputRange: ts, outputRange: vs, extrapolate: "clamp"});
}

/** a cena entre o narrador e o placar, enquanto dura a comemoração com replay (senão, nada): do gol, de uma grande chance
 *  perdida, de um pênalti perdido no jogo ou de uma cobrança da disputa */
export function Replay({G, P}: {G: Jogo; P: Partida}) {
  const agora = performance.now(), rep = cenaNaTela(vv, agora);
  // uma cobrança da disputa de pênaltis (rot.disp), uma chance de P.ch (rot.ch) ou um lance do jogo (o gol ou o pênalti perdido)
  const tem = rep && (rep.rot.disp != null ? !!P.pen?.seq?.[rep.rot.disp] : rep.rot.ch != null ? !!P.ch?.[rep.rot.ch] : !!P.ev[rep.rot.i]);
  return rep && tem ? <Cena key={`${rep.rot.disp ?? ""}|${rep.rot.ch ?? ""}|${rep.rot.i}|${rep.t0}`} G={G} P={P} rep={rep} suspense={emSuspense(vv, agora)} /> : null;
}

// suspense: a jogada ainda não se resolveu, e o rodapé só diz de quem é o ataque
const Cena = memo(function Cena({G, P, rep, suspense}: {G: Jogo; P: Partida; rep: Rep; suspense: boolean}) {
  const c = useCores(), rot = rep.rot, cob = rot.disp != null, cha = rot.ch != null ? P.ch![rot.ch] : null, e = cob || cha ? null : P.ev[rot.i];
  const inv = rot.l !== ladoDe(P, G.clube), s = P[rot.l], pp = e?.[1] === "pp", min = cha ? cha[0] : e ? e[0] : 0;
  const autor = G.P[cob ? P.pen!.seq![rot.disp!][1] : cha ? cha[3] : e![2]], perdeu = !!rot.fim && rot.fim !== "gol";
  const [em3D, setEm3D] = useState(tem3D), ataque = useMemo(() => { const ini = cob ? null : inicioDaCena(rot).parada; return ini ? `${PARADAS[ini]} para ${artC(s)}` : `Ataque ${doC(s)}`; }, [rot, cob, s]);
  const [larg, setLarg] = useState(0), t = useRef(new Animated.Value(tempoDaCena(rep, performance.now()) / rep.dur)).current;
  // a rede que estufa onde a bola bate (só no gol): o caminho do fundo muda com o tempo da cena, que para isso anda também
  // fora do driver nativo (tr; na web, é o próprio t)
  const es = useMemo(() => perdeu ? null : estufaCena(rot), [rot, perdeu]), tr = useRef(nativo ? new Animated.Value(0) : t).current;
  // o tempo da cena anda sozinho até o fim (a tela pode ser refeita no meio: continua de onde estava)
  useEffect(() => {
    if (!larg || em3D) return;  // em 3D, quem move o tempo é a cena (Quadro3D)
    const foi = tempoDaCena(rep, performance.now()), de = foi / rep.dur, duration = rep.dur - foi;
    t.setValue(de);
    const anda = Animated.timing(t, {toValue: 1, duration, easing: Easing.linear, useNativeDriver: nativo});
    const rede = tr !== t && es ? Animated.timing(tr, {toValue: 1, duration, easing: Easing.linear, useNativeDriver: false}) : null;
    if (rede) tr.setValue(de);
    anda.start(); rede?.start();
    return () => { anda.stop(); rede?.stop(); };
  }, [larg, rep, t, tr, es, em3D]);
  // u: quantos pontos da tela vale uma unidade do desenho; H: a altura da cena
  const u = larg / LARG, H = larg * ALT / LARG, [ox, oy] = origemCena(inv);
  const m = useMemo(() => {
    if (!larg) return null;
    const px = (x: number, y: number) => { const [X, Y] = pontoCena(inv, x, y); return [u * (X - ox), u * (Y - oy)] as const; };
    const atores = rot.atores.map(a => ({a, x: faixaDe(t, a.q.map(p => [p[0], px(p[1], p[2])[0] - 3.7 * u] as const)), y: faixaDe(t, a.q.map(p => [p[0], px(p[1], p[2])[1] - 4 * u] as const))}));
    // a bola cresce quando sobe; a sombra fica no chão, mais longe e mais fraca. Dentro do gol, a bola fica menor e por baixo
    // da rede: na hora do gol, a bola em campo some (fora) e a de dentro do gol aparece no mesmo lugar (dentro)
    const g = rot.tGol, troca = (a: number) => t.interpolate({inputRange: [0, g, g + 1e-4, 1 + 2e-4], outputRange: [a, a, 1 - a, 1 - a], extrapolate: "clamp"});
    const B = rot.bola.map(([t, x, y, h]) => [t, x, y, alturaNoDesenho(h)] as const), dentro = (p: readonly number[]) => es && p[2] < 0 ? DESENHO.dentro : 1, bola = {
      x: faixaDe(t, B.map(p => [p[0], px(p[1], p[2])[0] - 1.35 * u] as const)), y: faixaDe(t, B.map(p => [p[0], px(p[1], p[2])[1] - (p[3] * 1.6 + 1.35) * u] as const)),
      s: faixaDe(t, B.map(p => [p[0], (1 + p[3] * 0.55) * dentro(p)] as const)), fora: es ? troca(1) : 1, dentro: troca(0),
      sx: faixaDe(t, B.map(p => [p[0], px(p[1], p[2])[0] + (p[3] * 1.2 - 1.25) * u] as const)), sy: faixaDe(t, B.map(p => [p[0], px(p[1], p[2])[1] + (0.1 + p[3] * 1.4) * u] as const)),
      so: faixaDe(t, B.map(p => [p[0], 1 - p[3] * 0.45] as const)), ss: faixaDe(t, B.map(p => [p[0], dentro(p)] as const))
    };
    // a câmera: o pedaço [x, y, largura] do desenho que enche a cena (a escala é em torno do centro da vista)
    const V = cameraCena(rot, inv), z = (v: readonly number[]) => LARG / v[3];
    const cam = {
      x: faixaDe(t, V.map(v => [v[0], u * z(v) * (ox - v[1]) + larg / 2 * (z(v) - 1)] as const)), y: faixaDe(t, V.map(v => [v[0], u * z(v) * (oy - v[2]) + H / 2 * (z(v) - 1)] as const)),
      s: faixaDe(t, V.map(v => [v[0], z(v)] as const))
    };
    const gol = t.interpolate({inputRange: [0, g, Math.min(1, g + 60 / rep.dur) + 1e-4, 1 + 2e-4], outputRange: [0, 0, 1, 1], extrapolate: "clamp"});
    // o fundo da rede: estufa onde a bola bate e fica um pouco marcado onde ela parou
    const r0 = redeCena(es?.x), rede = es ? {chao: faixaDe(tr, es.q.map(([a, b]) => [a, redeCena(es.x, b).chao] as const)), contorno: faixaDe(tr, es.q.map(([a, b]) => [a, redeCena(es.x, b).contorno] as const))} : r0;
    return {atores, bola, cam, gol, rede};
  }, [larg, rot, rep.dur, inv, t, tr, es, u, H, ox, oy]);
  // nas camisas, o número de cada um; o nome, só de quem a frase do narrador cita (na disputa e no pênalti perdido, o
  // cobrador e o goleiro; na grande chance, quem finalizou e, se ele defendeu, o goleiro). Quem está com a camisa 1 aparece
  // com o desenho dela (listras, faixas), e o número vai na cor que se lê no peito
  const citaGoleiro = useMemo(() => cob || pp || (cha ? cha[2] === "def" : comoDoGol(G, P, rot.i).modelo.includes("{g}")), [G, P, rot.i, cob, pp, cha]);
  // o número e o nome de cada um, para a cena em 3D
  const quem = useMemo(() => {
    const numeros: Record<string, number> = {}, nomes: Record<string, string> = {};
    for (const a of rot.atores) if (a.id != null) { const p = G.P[a.id]; if (p.cam) numeros[a.k] = p.cam; if (a.papel === "a" || a.papel === "b" || (a.papel === "g" && citaGoleiro)) nomes[a.k] = nomeCurto(p.n); }
    return {numeros, nomes};
  }, [rot, G, citaGoleiro]);
  const ator = ({a, x, y}: {a: AtorCena; x: Animated.AnimatedInterpolation<number>; y: Animated.AnimatedInterpolation<number>}) => {
    const gk = a.papel === "g", lado = a.papel === "d" || gk ? "def" : "at", um = gk ? null : rot.cores.um[lado], p = a.id != null ? G.P[a.id] : null;
    const tinta = txt(gk ? rot.cores.gol : um ? corPeito(um) : rot.cores[lado][0]), borda = !!um && !!desenhoCamisa(um), tam = 7.4 * u;
    const nome = p && (a.papel === "a" || a.papel === "b" || (gk && citaGoleiro)) ? nomeCurto(p.n) : "";
    return (
      <Animated.View key={a.k} style={[estilos.ator, {width: tam, height: tam, transform: [{translateX: x}, {translateY: y}]}]}>
        <View style={{position: "absolute", left: 0.8 * u, top: 6.55 * u, width: 5.8 * u, height: 1.9 * u, borderRadius: u, backgroundColor: "rgba(0,0,0,.2)"}} />
        {gk ? <CamisaCores tam={tam} corpo={rot.cores.gol} mangas={escurecer(rot.cores.gol, 0.72)} gola={rot.cores.def[0]} faixa />
          : um ? <Camisa s={um} tam={tam} contorno={TRACO} />
          : <CamisaCores tam={tam} corpo={rot.cores[lado][0]} mangas={rot.cores[lado][1]} gola={rot.cores[lado][1]} />}
        {p?.cam ? <Text maxFontSizeMultiplier={1} style={[estilos.num, {top: 2.85 * u, fontSize: 3.4 * u, lineHeight: 3.9 * u, color: tinta}, borda && {textShadowColor: tinta === "#fff" ? "#111" : "#fff", textShadowRadius: 0.45 * u}]}>{p.cam}</Text> : null}
        {nome ? (
          <View style={{position: "absolute", left: -11.3 * u, width: 30 * u, top: (gk && !inv ? -4.1 : 7.9) * u, alignItems: "center"}}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[estilos.nome, {fontSize: 3.1 * u, lineHeight: 3.7 * u}]}>{nome}</Text>
          </View>
        ) : null}
      </Animated.View>
    );
  };
  // as faixas do gramado andam com a câmera; o gol (e as medidas do motor) fica em cima ou, no gol do adversário, embaixo
  const faixas = Array.from({length: 6}, (_, i) => <Rect key={i} x={-DESENHO.lado} y={oy + i * 13 + 6.5} width={LARG} height={6.5} fill={c.campo2} />);
  const noGol = inv ? `translate(100 ${FUNDO * ESC}) scale(-1 ${-ESC})` : `scale(1 ${ESC})`;
  // a bola (a em campo ou a de dentro do gol), visível conforme op
  const bolaNa = (op: number | Animated.AnimatedInterpolation<number>) => m && (
    <Animated.View style={[estilos.ator, {width: 2.7 * u, height: 2.7 * u, opacity: op, transform: [{translateX: m.bola.x}, {translateY: m.bola.y}, {scale: m.bola.s}]}]}>
      <BolaDesenho tam={2.7 * u} />
    </Animated.View>
  );
  // do campinho para a cena: uma passagem curta
  const [abre] = useState(() => new Animated.Value(cob ? 1 : 0.15));
  useEffect(() => { Animated.timing(abre, {toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: nativo}).start(); }, [abre]);
  return (
    <Animated.View style={{opacity: abre}}><Pressable testID="vivoRep" accessibilityRole="button" accessibilityLabel={cob ? `Cobrança de pênalti de ${autor.n}, ${doC(s)}. Toque para pular` : `${ataque}, aos ${min} minutos. Toque para pular`}
      onPress={pularReplay} onLayout={ev => { const w = Math.round(ev.nativeEvent.layout.width); if (w !== larg) setLarg(w); }} style={estilos.rep}>
      <View style={[estilos.quadro, {height: H || undefined, aspectRatio: H ? undefined : LARG / ALT, backgroundColor: em3D ? "#123524" : c.campo1}]} pointerEvents="none">
        {em3D && larg ? <Quadro3D key={larg} G={G} rep={rep} tempo={t} larg={larg} alt={H} numeros={quem.numeros} nomes={quem.nomes} aoFalhar={() => setEm3D(false)} /> : null}
        {m && !em3D ? (
          <Animated.View style={{position: "absolute", left: 0, top: 0, width: larg, height: H, transform: [{translateX: m.cam.x}, {translateY: m.cam.y}, {scale: m.cam.s}]}}>
            {/* de baixo para cima: o campo, a sombra da bola, a bola dentro do gol, a rede, os jogadores e a bola em campo (por
                cima de todos). Quando a bola cruza a linha, ela passa a ser a de dentro do gol, que a rede cobre (malha e borda) */}
            <Svg width={larg} height={H} viewBox={`${ox} ${oy} ${LARG} ${ALT}`} accessible={false}>
              {faixas}
              <Grupo transform={noGol}>
                <Path d={LINHAS} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth={0.42} />
                <Circle cx={50} cy={16.18} r={0.55} fill="rgba(255,255,255,.6)" />
              </Grupo>
            </Svg>
            <Animated.View style={[estilos.ator, {width: 2.5 * u, height: 1.6 * u, borderRadius: u, backgroundColor: "rgba(0,0,0,.3)", opacity: m.bola.so, transform: [{translateX: m.bola.sx}, {translateY: m.bola.sy}, {scale: m.bola.ss}]}]} />
            {es ? bolaNa(m.bola.dentro) : null}
            <Svg width={larg} height={H} viewBox={`${ox} ${oy} ${LARG} ${ALT}`} accessible={false} style={estilos.ator}>
              <Grupo transform={noGol}>
                <PathAnimado d={m.rede.chao} fill="rgba(255,255,255,.14)" />
                <Path d={REDE} fill="none" stroke="rgba(255,255,255,.5)" strokeWidth={0.14} />
                <PathAnimado d={m.rede.contorno} fill="none" stroke="rgba(255,255,255,.85)" strokeWidth={0.35} />
                <Path d="M44.62 0H55.38" stroke="#fff" strokeWidth={0.7} strokeLinecap="round" />
              </Grupo>
            </Svg>
            {m.atores.map(ator)}
            {bolaNa(m.bola.fora)}
          </Animated.View>
        ) : null}
        {m ? (
          <Animated.View style={[estilos.gol, inv && !em3D ? {justifyContent: "flex-start", paddingTop: H * 0.09} : {justifyContent: "flex-end", paddingBottom: H * 0.09}, {opacity: m.gol}]}>
            <Text maxFontSizeMultiplier={1} style={[estilos.golTxt, perdeu ? {color: "#fff", fontSize: Math.max(30, Math.min(56, larg * 0.11))} : {fontSize: Math.max(44, Math.min(84, larg * 0.17))}]}>{GRITOS[rot.fim || "gol"]}</Text>
          </Animated.View>
        ) : null}
      </View>
      <View style={estilos.rodape} pointerEvents="none">
        <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={estilos.rodTxt}>{suspense ? `${min}' · ${ataque}` : cob ? `Pênaltis · ${nomeCurto(autor.n)} (${nomeC(s)})` : cha ? `Chance · ${min}' · ${nomeCurto(autor.n)} (${nomeC(s)})` : pp ? `Pênalti · ${min}' · ${nomeCurto(autor.n)} (${nomeC(s)})` : `Replay · ${min}' · gol ${doC(s)}`}</Text>
        <Text maxFontSizeMultiplier={1.3} style={estilos.rodPular}>toque para pular</Text>
      </View>
    </Pressable></Animated.View>
  );
});

const estilos = StyleSheet.create({
  rep: {marginBottom: 16, backgroundColor: "#0f3b25", borderRadius: 18, overflow: "hidden"},
  quadro: {width: "100%", overflow: "hidden"},
  ator: {position: "absolute", left: 0, top: 0},
  num: {position: "absolute", left: 0, right: 0, textAlign: "center", fontFamily: titulo(800), textShadowOffset: {width: 0, height: 0}},
  nome: {textAlign: "center", fontFamily: titulo(700), letterSpacing: 0.1, color: "#fff", textShadowColor: "rgba(0,0,0,.8)", textShadowOffset: {width: 0, height: 0}, textShadowRadius: 2.5},
  gol: {position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center"},
  golTxt: {fontFamily: titulo(800), letterSpacing: 6, color: "#ffd400", textShadowColor: "rgba(0,0,0,.55)", textShadowOffset: {width: 0, height: 3}, textShadowRadius: 6},
  rodape: {flexDirection: "row", justifyContent: "space-between", gap: 10, paddingTop: 5, paddingHorizontal: 12, paddingBottom: 6},
  rodTxt: {flexShrink: 1, fontFamily: texto(600), fontSize: 12.5, lineHeight: 16, color: "#fff"},
  rodPular: {fontFamily: texto(400), fontSize: 12.5, lineHeight: 16, color: "#cfe7d7"}
});
