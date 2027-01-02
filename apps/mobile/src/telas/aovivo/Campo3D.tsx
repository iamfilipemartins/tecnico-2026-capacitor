// O campinho ao vivo em 3D no app: a cena de @jogo/cena3d/campo (a mesma da versão web, campinho3d.js) desenhada pelo expo-gl.
// O motor diz a posse, os chutes e as posições de cada minuto, e a cena joga entre eles, no ritmo dela; ela só anda com a bola
// rolando (ou numa substituição, ou num lance). Os gols e as grandes chances acontecem nela, e o replay curto do gol também: quem cuida
// disso é @jogo/cena3d/palco. Se o aparelho não consegue ou não acompanha, avisa e o campinho volta a ser o visto de cima
// (Campinho.tsx).
import {useEffect, useRef, useState} from "react";
import {Animated, PixelRatio, Platform, StyleSheet, Text, View} from "react-native";
import {GLView, type ExpoWebGLRenderingContext} from "expo-gl";
import {criarCampo, type Campo3D} from "@jogo/cena3d/campo";
import {compasso, criarDegraus} from "@jogo/cena3d/compasso";
import {opcoesDoCampo} from "@jogo/cena3d/opcoes";
import {criarPalco, type Palco} from "@jogo/cena3d/palco";
import {doCampo} from "@jogo/cena3d/trilha";
import {quadrosDaCena} from "@jogo/motor/campo";
import {nomeCurto} from "@jogo/motor/consultas";
import {ritmoDoCampo, vinheta, type Caso, type Deixa, type Parada} from "@jogo/motor/aovivo";
import type {BolaParada} from "@jogo/motor/replay";
import type {Jogo, Partida} from "@jogo/motor/tipos";
import {texto, titulo} from "../../tema";
import {vv} from "./estado";
import {casoCobrou, casoHouve, casoSaiu, fundoDoLance, golDoLance, lanceMudou, mudaPerigo, noPalco, somDoJogo} from "./relogio";
import {rendererDo} from "./Replay3D";

// 60 quadros por segundo (SESSENTA pula um sim e outro não nas telas de 120); se o aparelho não acompanha (mais de FOLGA ms por quadro, na média), primeiro uma
// sombra mais leve e, se não bastar, 30, um quadro sim e outro não, até ele se recuperar; e com mais do que LENTO (ms) por quadro, várias vezes seguidas, desiste do 3D
const FOLGA = 24, LENTO = 90, QUADROS = [{minimo: 12, media: 1000 / 60, bom: 0}, {minimo: 12, media: 1000 / 60, bom: 19}, {minimo: 28, media: 1000 / 30, bom: 38}];
// quanto do tempo perdido num engasgo volta, aos poucos (ms)
const ATRASO = 300;
const degraus = criarDegraus(QUADROS.length);  // o mesmo em todos os jogos
/** T: a partida como a tela a conta (partidaNaTela); rola: o jogo está andando; parada: a substituição que está na tela (a do
 *  motor), ou null; segura: há uma a caminho, que a transição ainda não abriu; lance: um gol ou uma chance está acontecendo no campinho; caso: o cartão ou a lesão em
 *  curso, ou null; aoAvisar: a bola para antes do lance, e em quê */
interface Props {G: Jogo; P: Partida; T: Partida; m: number; larg: number; alt: number; esconder: boolean; rola: boolean; parada: Parada | null; segura: boolean; lance: boolean; caso: Caso | null; aoAvisar: (d: Deixa, qual: BolaParada) => void; aoFalhar: () => void}

export function Quadro3DCampo({G, P, T, m, larg, alt, esconder, rola, parada, segura, lance, caso, aoAvisar, aoFalhar}: Props) {
  const s = useRef({campo: null as Campo3D | null, palco: null as Palco | null, noLance: null as "gol" | "chance" | null, partida: null as Partida | null, lance: null as string | null, m: -1, voltou: false, rola: false, parada: null as Parada | null, caso: null as Caso | null, houve: false, saiu: false, cobra: 0, lances: -1, passo: compasso(), media: 1000 / 60, desenha: null as (() => void) | null, solta: null as (() => void) | null, laco: 0, antes: 0, lento: 0, vivo: true, esconder: false, ouvidos: 0}).current;
  const [nome, setNome] = useState(""), [lugar] = useState(() => new Animated.ValueXY({x: -999, y: 0})), mostrado = useRef("");
  useEffect(() => { s.vivo = true;
    // onde cada um está, para a cena de um lance escolher quem está mais perto (o motor pergunta na hora do lance)
    const onde = () => s.campo && !s.esconder ? new Map([...s.campo.jogo.gente.values()].map(g => [g.id, [g.x, g.z] as const])) : null; vv.onde = onde;
    // e se a bola ainda não saiu do meio-campo (o relógio espera por ela)
    const noMeio = () => s.campo && s.desenha && s.rola && !s.esconder ? s.campo.noMeio : null; vv.noMeio = noMeio;
    // e se um gol ou uma chance pode acontecer nele agora
    const encena = () => !!s.campo && !!s.desenha && s.rola && !s.esconder; vv.encena = encena;
    return () => { s.vivo = false; noPalco(null); if (vv.encena === encena) vv.encena = undefined; if (vv.onde === onde) vv.onde = undefined; if (vv.noMeio === noMeio) vv.noMeio = undefined; mudaPerigo(false); cancelAnimationFrame(s.laco); s.campo?.livrar(); s.campo = null; s.solta?.(); s.solta = null; }; }, [s]);
  // o que vai por cima do campo: o grito do lance, o rodapé do replay e a transição nas cores do time
  const [grito, setGrito] = useState<{txt: string; gol: boolean} | null>(null), [rodape, setRodape] = useState<{txt: string; medida: string | null} | null>(null), [cores, setCores] = useState<[string, string]>(["#000", "#fff"]), [faixa] = useState(() => new Animated.Value(-9999)), posto = useRef({grito: "", rodape: "", cores: "", faixa: false}).current;
  const porCima = () => {
    const o = s.palco!.porCima(performance.now()), g = o.grito?.txt ?? "", r = o.rodape ?? ""; if (g !== posto.grito) { posto.grito = g; setGrito(o.grito); } if (r !== posto.rodape) { posto.rodape = r; setRodape(o.rodape ? {txt: o.rodape, medida: o.medida} : null); }
    if (o.vinheta) { const c = o.vinheta.cores.join(); if (c !== posto.cores) { posto.cores = c; setCores(o.vinheta.cores); } posto.faixa = true; faixa.setValue(o.vinheta.x * larg); } else if (posto.faixa) { posto.faixa = false; faixa.setValue(-9999); }
  };
  // manda os quadros do minuto para a cena e a põe para andar
  const manda = () => {
    s.esconder = esconder;
    if (esconder) { s.voltou = true; s.rola = false; return; }
    if (!s.desenha || !s.vivo) return;
    if (s.partida !== P || !s.campo) { s.campo?.livrar(); s.campo = criarCampo(opcoesDoCampo(G, P, {proporcao: larg / alt, sombra: 1024, numero: id => G.P[id]?.cam})); s.campo.sombraLeve(degraus.degrau > 0); s.partida = P; s.lance = s.noLance = null; s.m = -1; s.parada = s.caso = null;
      s.palco = criarPalco(G, P, s.campo, vv, {toca: somDoJogo, fundo: fundoDoLance, avisa: q => { if (vv.gol?.deixa) aoAvisar(vv.gol.deixa, q); }, gol: golDoLance, mudou: lanceMudou}); noPalco(s.palco); }
    // num lance, o campinho segue de onde está. Depois de um gol, ele volta na saída de bola; depois de uma chance perdida, o jogo continua de
    // onde todos estão
    const troca = parada && parada !== s.parada, voltou = s.voltou || (!lance && s.noLance === "gol"), seguiu = !lance && s.noLance === "chance", mudou = s.m !== m || s.lances !== T.ev.length || voltou || seguiu || !!troca;
    if (!segura && !(lance && s.noLance)) { if (seguiu) s.campo.pulaLance(); if (mudou) for (const {q, corte} of quadrosDaCena(G, T, m, s.lance, voltou, seguiu)) { s.campo.jogada(q, corte || !!vv.semReplay); s.lance = q.lance; } s.m = m; s.lances = T.ev.length; s.voltou = false; }
    s.noLance = lance ? vv.gol?.chance ? "chance" : "gol" : null;
    // a cena das substituições começa (ou foi pulada)
    if (troca) { s.parada = parada; s.campo.troca(parada.duplas, Math.max(300, parada.ate - performance.now()) / 1000); } else if (!parada && s.campo.trocando) s.campo.troca([], 0);
    // um cartão ou uma lesão acontece (ou foi pulado)
    if (caso && caso !== s.caso) { const ritmo = ritmoDoCampo(G), dura = (ms: number) => Math.max(0.2, ms * ritmo / 1000); s.houve = s.saiu = false; s.cobra = 0; s.campo.ocorre(caso, {falta: dura(caso.falta - performance.now()), cartao: dura(caso.cartao - caso.falta), fim: dura((vv.gol?.ate ?? caso.cartao) - caso.cartao)}); } else if (!caso && s.campo.caso) s.campo.ocorre(null);
    // depois do cartão, a cobrança
    if (caso && caso.cobra != null && !s.cobra) { s.cobra = 1; s.campo.cobra(Math.max(0.2, ((vv.gol?.ate ?? 0) - performance.now()) * ritmoDoCampo(G) / 1000)); }
    s.caso = caso;
    const anda0 = rola && !vv.semReplay, corre = anda0 || (!vv.semReplay && !!vinheta(vv, performance.now())); if (corre && !s.laco) { s.antes = 0; s.passo = compasso(ATRASO); s.laco = requestAnimationFrame(anda); }
    s.rola = anda0; if (!corre) { cancelAnimationFrame(s.laco); s.laco = 0; s.desenha(); }
  };
  const desiste = () => { cancelAnimationFrame(s.laco); s.campo?.livrar(); s.campo = null; s.desenha = null; if (s.vivo) aoFalhar(); };
  const anda = (quando: number) => {
    s.laco = 0; const agora = performance.now(); if (!s.vivo || s.esconder || !s.campo || !s.desenha || (!s.rola && !vinheta(vv, agora))) return;
    const foi = s.antes ? quando - s.antes : 0; if (foi && foi < QUADROS[degraus.degrau].minimo) { s.laco = requestAnimationFrame(anda); return; }
    s.antes = quando; s.lento = foi > LENTO ? s.lento + 1 : Math.max(0, s.lento - 1); if (s.lento > 40) { desiste(); return; }
    s.media += (Math.min(100, foi || s.media) - s.media) * 0.03;
    if ((degraus.degrau < 2 && s.media > FOLGA && degraus.desce(quando)) || degraus.anda(quando, s.media < QUADROS[degraus.degrau].bom)) { s.media = QUADROS[degraus.degrau].media; s.campo.sombraLeve(degraus.degrau > 0); }
    try {
      const dt = Math.min(0.08, s.passo(quando) / 1000); if (!s.palco!.quadro(dt, agora)) s.campo.passo(s.rola ? dt * (s.campo.trocando ? 1 : ritmoDoCampo(G)) : 0); if (!s.campo) return; s.desenha(); s.laco = requestAnimationFrame(anda);
      // os toques na bola, os chutes, as defesas e os apitos deste quadro
      const l = s.campo.ouvir(); if (l.length) somDoJogo(l.map(b => doCampo(P, b, s.ouvidos++))); mudaPerigo(s.campo.jogo.perigo);
      if (s.caso && !s.houve && s.campo.caso?.parou) { s.houve = true; casoHouve(); }
      if (s.caso && !s.saiu && s.campo.caso?.saiu) { s.saiu = true; casoSaiu(); }
      if (s.caso && s.cobra === 1 && !s.campo.caso) { s.cobra = 2; casoCobrou(); }
    } catch { desiste(); }
  };
  useEffect(() => { try { manda(); } catch { desiste(); } });
  const abre = (gl: ExpoWebGLRenderingContext) => {
    try {
      const r = rendererDo(gl); s.solta = () => r.dispose();
      s.desenha = () => {
        const c = s.campo; if (!c) return; r.render(c.cena, c.camera); gl.endFrameEXP(); porCima();
        // o nome fica embaixo dos pés de quem está com a bola, sem sair do campo
        const n = c.nome(), t = n ? nomeCurto(G.P[n.id].n) : ""; if (t !== mostrado.current) { mostrado.current = t; setNome(t); }
        if (n) lugar.setValue({x: Math.max(-40, Math.min(larg - 120, n.x * larg - 80)), y: Math.min(alt - 19, n.y * alt)});
      };
      manda();
    } catch { desiste(); }
  };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <GLView style={{width: larg, height: alt}} msaaSamples={PixelRatio.get() >= 3 ? 2 : 4} onContextCreate={abre} />
      <Animated.View style={[estilos.nome, {opacity: nome ? 1 : 0, transform: [{translateX: lugar.x}, {translateY: lugar.y}]}]}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1} style={estilos.txt}>{nome}</Text>
      </Animated.View>
      {grito ? <Grito {...grito} larg={larg} /> : null}
      {rodape ? <View testID="rodapeReplay" style={estilos.rodape}><View style={estilos.rodLado}><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={estilos.rodTxt}>{rodape.txt}</Text>{rodape.medida ? <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={estilos.rodMedida}>{rodape.medida}</Text> : null}</View><Text maxFontSizeMultiplier={1.2} style={estilos.rodPular}>toque para pular</Text></View> : null}
      <Animated.View style={[estilos.faixa, {left: -larg * 0.3, width: larg * 1.6, transform: [{translateX: faixa}, {skewX: "-12deg"}]}]}>
        {LISTRAS.map(([parte, k], i) => <View key={i} style={{width: larg * 1.6 * parte, backgroundColor: k == null ? undefined : cores[k]}} />)}
      </Animated.View>
    </View>
  );
}
// a faixa da transição: a parte da largura de cada listra e a cor dela (0 e 1: as do time; null: o campo aparece)
const LISTRAS: [number, 0 | 1 | null][] = [[0.025, 1], [0.015, null], [0.03, 0], [0.02, 1], [0.82, 0], [0.02, 1], [0.03, 0], [0.015, null], [0.025, 1]];
/** o grito do lance que se resolveu, em cima */
function Grito({txt, gol, larg}: {txt: string; gol: boolean; larg: number}) {
  const [k] = useState(() => new Animated.Value(0.6)); useEffect(() => { Animated.spring(k, {toValue: 1, friction: 5, tension: 160, useNativeDriver: Platform.OS !== "web"}).start(); }, [k]);
  return <Animated.View testID="grito" style={[estilos.grito, {transform: [{scale: k}]}]}><Text maxFontSizeMultiplier={1} style={[estilos.gritoTxt, gol ? {fontSize: Math.max(38, Math.min(84, larg * 0.13))} : {color: "#fff", fontSize: Math.max(28, Math.min(56, larg * 0.09))}]}>{txt}</Text></Animated.View>;
}
const estilos = StyleSheet.create({
  faixa: {position: "absolute", top: 0, bottom: 0, flexDirection: "row"},
  grito: {position: "absolute", left: 0, right: 0, top: "4%", alignItems: "center"},
  gritoTxt: {fontFamily: titulo(800), letterSpacing: 4, color: "#ffd400", textShadowColor: "rgba(0,0,0,.55)", textShadowOffset: {width: 0, height: 3}, textShadowRadius: 6},
  rodape: {position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 10, paddingTop: 6, paddingHorizontal: 12, paddingBottom: 7, backgroundColor: "rgba(6,18,12,.72)"},
  rodLado: {flexShrink: 1},
  rodTxt: {fontFamily: texto(600), fontSize: 12.5, lineHeight: 16, color: "#fff"},
  rodMedida: {fontFamily: titulo(700), fontSize: 17, lineHeight: 20, letterSpacing: 0.5, color: "#ffd400"},
  rodPular: {fontFamily: texto(400), fontSize: 12.5, lineHeight: 16, color: "#cfe7d7"},
  nome: {position: "absolute", left: 0, top: 0, width: 160, height: 19, alignItems: "center"},
  txt: {fontFamily: titulo(700), fontSize: 14, lineHeight: 17, letterSpacing: 0.3, color: "#fff", textShadowColor: "rgba(0,0,0,.85)", textShadowOffset: {width: 0, height: 0}, textShadowRadius: 3}
});
