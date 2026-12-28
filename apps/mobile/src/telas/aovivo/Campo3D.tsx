// O campinho ao vivo em 3D no app: a cena de @jogo/cena3d/campo (a mesma da versão web, campinho3d.js) desenhada pelo expo-gl.
// O motor diz os quadros de cada minuto e a cena faz o caminho entre eles, no ritmo dela. Se o aparelho não consegue ou não
// acompanha, avisa e o campinho volta a ser o visto de cima (Campinho.tsx).
import {useEffect, useRef, useState} from "react";
import {Animated, PixelRatio, StyleSheet, Text, View} from "react-native";
import {GLView, type ExpoWebGLRenderingContext} from "expo-gl";
import {criarCampo, type Campo3D} from "@jogo/cena3d/campo";
import {opcoesDoCampo} from "@jogo/cena3d/opcoes";
import {quadrosDaCena} from "@jogo/motor/campo";
import {nomeCurto} from "@jogo/motor/consultas";
import type {Jogo, Partida} from "@jogo/motor/tipos";
import {titulo} from "../../tema";
import {vv} from "./estado";
import {rendererDo} from "./Replay3D";

// 30 quadros por segundo bastam para o campo todo; com mais do que LENTO (ms) por quadro, várias vezes seguidas, desiste
const QUADRO = 30, LENTO = 90;
interface Props {G: Jogo; P: Partida; m: number; larg: number; alt: number; esconder: boolean; aoFalhar: () => void}

export function Quadro3DCampo({G, P, m, larg, alt, esconder, aoFalhar}: Props) {
  const s = useRef({campo: null as Campo3D | null, partida: null as Partida | null, lance: null as string | null, m: -1, voltou: false, desenha: null as (() => void) | null, solta: null as (() => void) | null, laco: 0, antes: 0, lento: 0, vivo: true, esconder: false}).current;
  const [nome, setNome] = useState(""), [lugar] = useState(() => new Animated.ValueXY({x: -999, y: 0})), mostrado = useRef("");
  useEffect(() => { s.vivo = true; return () => { s.vivo = false; cancelAnimationFrame(s.laco); s.campo?.livrar(); s.campo = null; s.solta?.(); s.solta = null; }; }, [s]);
  // manda os quadros do minuto para a cena e a põe para andar
  const manda = () => {
    s.esconder = esconder;
    if (esconder) { s.voltou = true; return; }
    if (!s.desenha || !s.vivo) return;
    if (s.partida !== P || !s.campo) { s.campo?.livrar(); s.campo = criarCampo(opcoesDoCampo(P, {proporcao: larg / alt, sombra: 1024, numero: id => G.P[id]?.cam})); s.partida = P; s.lance = null; s.m = -1; }
    if (s.m === m && !s.voltou) return;
    for (const {q, corte} of quadrosDaCena(G, P, m, s.lance, s.voltou)) { s.campo.jogada(q, corte || !!vv.semReplay); s.lance = q.lance; }
    s.m = m; s.voltou = false;
    cancelAnimationFrame(s.laco);
    if (vv.semReplay) s.desenha(); else { s.antes = performance.now(); s.laco = requestAnimationFrame(anda); }
  };
  const desiste = () => { cancelAnimationFrame(s.laco); s.campo?.livrar(); s.campo = null; s.desenha = null; if (s.vivo) aoFalhar(); };
  const anda = () => {
    if (!s.vivo || s.esconder || !s.campo || !s.desenha) return;
    const agora = performance.now(), foi = agora - s.antes; if (foi < QUADRO) { s.laco = requestAnimationFrame(anda); return; }
    s.antes = agora; s.lento = foi > LENTO ? s.lento + 1 : Math.max(0, s.lento - 1); if (s.lento > 40) { desiste(); return; }
    try { const mexe = s.campo.passo(Math.min(0.08, foi / 1000)); s.desenha(); if (mexe) s.laco = requestAnimationFrame(anda); } catch { desiste(); }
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
