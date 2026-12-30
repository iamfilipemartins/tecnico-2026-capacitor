// O campinho ao vivo em 3D no app: a cena de @jogo/cena3d/campo (a mesma da versão web, campinho3d.js) desenhada pelo expo-gl.
// O motor diz a posse, os chutes e as posições de cada minuto, e a cena joga entre eles, no ritmo dela; ela só anda com a bola
// rolando (ou numa substituição, ou levando a bola até o começo da cena de um lance). Se o aparelho não consegue ou não acompanha, avisa e o campinho volta a ser o visto de cima
// (Campinho.tsx).
import {useEffect, useRef, useState} from "react";
import {Animated, PixelRatio, StyleSheet, Text, View} from "react-native";
import {GLView, type ExpoWebGLRenderingContext} from "expo-gl";
import {criarCampo, type Campo3D} from "@jogo/cena3d/campo";
import {compasso, criarDegraus} from "@jogo/cena3d/compasso";
import {opcoesDoCampo} from "@jogo/cena3d/opcoes";
import {doCampo} from "@jogo/cena3d/trilha";
import {quadrosDaCena} from "@jogo/motor/campo";
import {nomeCurto} from "@jogo/motor/consultas";
import {ritmoDoCampo, type Caso, type Deixa, type Parada} from "@jogo/motor/aovivo";
import type {BolaParada} from "@jogo/motor/replay";
import type {Jogo, Partida} from "@jogo/motor/tipos";
import {titulo} from "../../tema";
import {vv} from "./estado";
import {abreJa, casoCobrou, casoHouve, casoSaiu, mudaPerigo, somDoJogo} from "./relogio";
import {rendererDo} from "./Replay3D";

// 60 quadros por segundo (SESSENTA pula um sim e outro não nas telas de 120); se o aparelho não acompanha (mais de FOLGA ms por quadro, na média), 30, um quadro sim e outro não,
// até ele se recuperar; e com mais do que LENTO (ms) por quadro, várias vezes seguidas, desiste do 3D
const FOLGA = 24, FOLGA_30 = 38, LENTO = 90, QUADROS = [{minimo: 12, media: 1000 / 60}, {minimo: 28, media: 1000 / 30}];
const degraus = criarDegraus(QUADROS.length);  // o mesmo em todos os jogos
/** T: a partida como a tela a conta (partidaNaTela); rola: o jogo está andando; parada: a substituição que está na tela (a do
 *  motor), ou null; deixa: a bola vai até o começo da cena de um lance (a do motor), ou null; caso: o cartão ou a lesão em
 *  curso, ou null; aoAvisar: a bola para antes da cena, e em quê */
interface Props {G: Jogo; P: Partida; T: Partida; m: number; larg: number; alt: number; esconder: boolean; rola: boolean; parada: Parada | null; deixa: Deixa | null; caso: Caso | null; aoAvisar: (d: Deixa, qual: BolaParada) => void; aoFalhar: () => void}

export function Quadro3DCampo({G, P, T, m, larg, alt, esconder, rola, parada, deixa, caso, aoAvisar, aoFalhar}: Props) {
  const s = useRef({campo: null as Campo3D | null, partida: null as Partida | null, lance: null as string | null, m: -1, voltou: false, rola: false, parada: null as Parada | null, deixa: null as Deixa | null, caso: null as Caso | null, houve: false, saiu: false, cobra: 0, lances: -1, dito: false, chegou: false, ritmo: 1, passo: compasso(), media: 1000 / 60, desenha: null as (() => void) | null, solta: null as (() => void) | null, laco: 0, antes: 0, lento: 0, vivo: true, esconder: false, ouvidos: 0}).current;
  const [nome, setNome] = useState(""), [lugar] = useState(() => new Animated.ValueXY({x: -999, y: 0})), mostrado = useRef("");
  useEffect(() => { s.vivo = true;
    // onde cada um está, para a cena de um lance escolher quem está mais perto (o motor pergunta na hora do lance)
    const onde = () => s.campo && !s.esconder ? new Map([...s.campo.jogo.gente.values()].map(g => [g.id, [g.x, g.z] as const])) : null; vv.onde = onde;
    // e se a bola ainda não saiu do meio-campo (o relógio espera por ela)
    const noMeio = () => s.campo && s.desenha && s.rola && !s.esconder ? s.campo.noMeio : null; vv.noMeio = noMeio;
    return () => { s.vivo = false; if (vv.onde === onde) vv.onde = undefined; if (vv.noMeio === noMeio) vv.noMeio = undefined; mudaPerigo(false); cancelAnimationFrame(s.laco); s.campo?.livrar(); s.campo = null; s.solta?.(); s.solta = null; }; }, [s]);
  // manda os quadros do minuto para a cena e a põe para andar
  const manda = () => {
    s.esconder = esconder;
    if (esconder) { s.voltou = true; s.rola = false; return; }
    if (!s.desenha || !s.vivo) return;
    if (s.partida !== P || !s.campo) { s.campo?.livrar(); s.campo = criarCampo(opcoesDoCampo(G, P, {proporcao: larg / alt, sombra: 1024, numero: id => G.P[id]?.cam})); s.partida = P; s.lance = null; s.m = -1; s.parada = s.deixa = s.caso = null; }
    const troca = parada && parada !== s.parada, mudou = s.m !== m || s.lances !== T.ev.length || s.voltou || !!troca;
    // numa deixa que já começou, o campinho segue de onde está
    if (mudou && !(deixa && deixa === s.deixa)) for (const {q, corte} of quadrosDaCena(G, T, m, s.lance, s.voltou)) { s.campo.jogada(q, corte || !!vv.semReplay); s.lance = q.lance; }
    s.m = m; s.lances = T.ev.length; s.voltou = false;
    // a cena das substituições começa (ou foi pulada)
    if (troca) { s.parada = parada; s.campo.troca(parada.duplas, Math.max(300, parada.dur - (performance.now() - parada.t0)) / 1000); } else if (!parada && s.campo.trocando) s.campo.troca([], 0);
    if (deixa && deixa !== s.deixa) { s.deixa = deixa; s.dito = s.chegou = false; s.ritmo = ritmoDoCampo(G); s.campo.levaAte(deixa.inicio, Math.max(200, deixa.dur - (performance.now() - deixa.t0)) / 1000 * s.ritmo); }
    // um cartão ou uma lesão acontece (ou foi pulado)
    if (caso && caso !== s.caso) { const ritmo = ritmoDoCampo(G), dura = (ms: number) => Math.max(0.2, ms * ritmo / 1000); s.houve = s.saiu = false; s.cobra = 0; s.campo.ocorre(caso, {falta: dura(caso.falta - performance.now()), cartao: dura(caso.cartao - caso.falta), fim: dura((vv.gol?.ate ?? caso.cartao) - caso.cartao)}); } else if (!caso && s.campo.caso) s.campo.ocorre(null);
    // depois do cartão, a cobrança
    if (caso && caso.cobra != null && !s.cobra) { s.cobra = 1; s.campo.cobra(Math.max(0.2, ((vv.gol?.ate ?? 0) - performance.now()) * ritmoDoCampo(G) / 1000)); }
    s.caso = caso;
    const anda0 = rola && !vv.semReplay; if (anda0 && !s.rola) { s.antes = 0; s.passo = compasso(); cancelAnimationFrame(s.laco); s.laco = requestAnimationFrame(anda); }
    s.rola = anda0; if (!anda0) { cancelAnimationFrame(s.laco); s.desenha(); }
  };
  const desiste = () => { cancelAnimationFrame(s.laco); s.campo?.livrar(); s.campo = null; s.desenha = null; if (s.vivo) aoFalhar(); };
  const anda = (quando: number) => {
    if (!s.vivo || s.esconder || !s.rola || !s.campo || !s.desenha) return;
    const foi = s.antes ? quando - s.antes : 0; if (foi && foi < QUADROS[degraus.degrau].minimo) { s.laco = requestAnimationFrame(anda); return; }
    s.antes = quando; s.lento = foi > LENTO ? s.lento + 1 : Math.max(0, s.lento - 1); if (s.lento > 40) { desiste(); return; }
    s.media += (Math.min(100, foi || s.media) - s.media) * 0.03;
    if (degraus.degrau === 0 ? s.media > FOLGA && degraus.desce(quando) : degraus.anda(quando, s.media < FOLGA_30)) s.media = QUADROS[degraus.degrau].media;
    try {
      const d = s.campo.deixa; s.campo.passo(Math.min(0.08, s.passo(quando) / 1000) * (s.campo.trocando ? 1 : d ? s.ritmo : ritmoDoCampo(G))); s.desenha(); s.laco = requestAnimationFrame(anda);
      // os toques na bola, os chutes, as defesas e os apitos deste quadro
      const l = s.campo.ouvir(); if (l.length) somDoJogo(l.map(b => doCampo(P, b, s.ouvidos++))); mudaPerigo(s.campo.jogo.perigo);
      if (s.caso && !s.houve && s.campo.caso?.parou) { s.houve = true; casoHouve(); }
      if (s.caso && !s.saiu && s.campo.caso?.saiu) { s.saiu = true; casoSaiu(); }
      if (s.caso && s.cobra === 1 && !s.campo.caso) { s.cobra = 2; casoCobrou(); }
      // a bola parada que vem aí é avisada, e a cena abre quando a bola chega
      if (d && s.deixa) { if (d.aviso && !s.dito) { s.dito = true; aoAvisar(s.deixa, d.aviso); } if (d.pronta && !s.chegou) { s.chegou = true; abreJa(); } }
    } catch { desiste(); }
  };
  useEffect(() => { try { manda(); } catch { desiste(); } });
  const abre = (gl: ExpoWebGLRenderingContext) => {
    try {
      const r = rendererDo(gl); s.solta = () => r.dispose();
      s.desenha = () => {
        const c = s.campo; if (!c) return; r.render(c.cena, c.camera); gl.endFrameEXP();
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
    </View>
  );
}
const estilos = StyleSheet.create({
  nome: {position: "absolute", left: 0, top: 0, width: 160, height: 19, alignItems: "center"},
  txt: {fontFamily: titulo(700), fontSize: 14, lineHeight: 17, letterSpacing: 0.3, color: "#fff", textShadowColor: "rgba(0,0,0,.85)", textShadowOffset: {width: 0, height: 0}, textShadowRadius: 3}
});
