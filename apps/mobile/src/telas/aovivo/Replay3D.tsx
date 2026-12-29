// O replay em 3D no app: a cena de @jogo/cena3d (a mesma da versão web, replay3d.js) desenhada pelo expo-gl. Se o aparelho
// não consegue (sem OpenGL ES 3, ou a cena falha), avisa e o replay volta a ser o visto de cima (Replay.tsx).
import {useEffect, useRef, useState} from "react";
import {Animated, PixelRatio, StyleSheet, Text, View} from "react-native";
import {GLView, type ExpoWebGLRenderingContext} from "expo-gl";
import {PCFShadowMap, WebGLRenderer} from "three";
import {passosDaPartida, passosDoPreparo} from "@jogo/cena3d/aquecer";
import {criarCena, type Cena3D} from "@jogo/cena3d/cena";
import {compasso} from "@jogo/cena3d/compasso";
import {opcoesDaCena} from "@jogo/cena3d/opcoes";
import {atrasarFesta, tempoDaCena, type CenaNaTela} from "@jogo/motor/aovivo";
import {REPLAY_GOL} from "@jogo/motor/data/base";
import type {Jogo, Partida} from "@jogo/motor/tipos";
import {titulo} from "../../tema";
import {vv} from "./estado";

let falhou = false;
/** a cena em 3D funciona neste aparelho (até que uma falhe) */
export const tem3D = () => !falhou;
let preparado = false;
/** monta as formas e as pinturas aos poucos, antes do jogo, para o primeiro lance não esperar por elas */
export function prepara3D() {
  if (preparado || falhou || !REPLAY_GOL) return;
  preparado = true;
  aosPoucos(passosDoPreparo(), 1000);
}
const aosPoucos = (passos: (() => void)[], espera: number) => { const faz = () => { passos.shift()?.(); if (passos.length) setTimeout(faz, 40); }; setTimeout(faz, espera); };
let daPartida: Partida | null = null;
/** as formas de quem joga a partida P, aos poucos, com o jogo já na tela */
export function preparaPartida(G: Jogo, P: Partida) {
  if (daPartida === P || falhou || !REPLAY_GOL) return;
  daPartida = P; prepara3D(); aosPoucos(passosDaPartida(G, P), 300);
}
/** o renderer do three no contexto do expo-gl (também no campinho, Campo3D.tsx) */
export function rendererDo(gl: ExpoWebGLRenderingContext): WebGLRenderer {
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  // o three pede um canvas; no aparelho não há um, e o contexto já vem pronto
  const canvas = {width: w, height: h, clientWidth: w, clientHeight: h, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl};
  const r = new WebGLRenderer({canvas: canvas as unknown as HTMLCanvasElement, context: gl as unknown as WebGL2RenderingContext, antialias: true});
  r.setPixelRatio(1); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; return r;
}
// num quadro só, a cena anda no máximo isto (ms): se o aparelho engasga, ela espera em vez de pular o lance
const PASSO = 80;
/** tempo: o da cena (0 a 1), que esta tela move e o grito acompanha */
interface Props {G: Jogo; rep: CenaNaTela; tempo: Animated.Value; larg: number; alt: number; numeros: Record<string, number>; nomes: Record<string, string>; aoFalhar: () => void; /** a cena chegou a t (0 a 1) */ aoPasso?: (t: number) => void}

export function Quadro3D({G, rep, tempo, larg, alt, numeros, nomes, aoFalhar, aoPasso}: Props) {
  const {rot, dur} = rep, vivo = useRef(true), laco = useRef(0), solta = useRef<(() => void) | null>(null);
  const [lugares] = useState(() => Object.keys(nomes).map(k => ({k, p: new Animated.ValueXY({x: -999, y: 0}), o: new Animated.Value(0)})));
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; cancelAnimationFrame(laco.current); solta.current?.(); solta.current = null; }; }, []);
  // desde quando a cena espera por esta tela
  const chegou = useRef(performance.now());
  const abre = (gl: ExpoWebGLRenderingContext) => {
    let c: Cena3D | null = null, r: WebGLRenderer | null = null;
    // sem 3D, a cena vista de cima começa de onde estava: o tempo desta tentativa não conta
    const desiste = () => { const agora = performance.now(); if (!c) atrasarFesta(vv, rep, agora - chegou.current, agora); falhou = true; cancelAnimationFrame(laco.current); if (vivo.current) aoFalhar(); };
    try {
      r = rendererDo(gl);
      c = criarCena(rot, opcoesDaCena(G, rot, {dur, proporcao: gl.drawingBufferWidth / gl.drawingBufferHeight, numeros, sombra: 1024, leve: true}));
    } catch { r?.dispose(); desiste(); return; }
    // o tempo só começa a contar com o primeiro quadro na tela; o que o preparo levou não é pulado
    const cena = c, ren = r; let ms = tempoDaCena(rep, chegou.current), antes = chegou.current, n = 0; const compassa = compasso();
    solta.current = () => { cena.livrar(); ren.dispose(); };
    const anda = (quando: number) => {
      if (!vivo.current) return;
      const agora = performance.now(), liso = compassa(quando), passo = n++ < 2 ? 0 : Math.min(PASSO, liso);
      ms = Math.min(dur, ms + passo); if (n <= 2) atrasarFesta(vv, rep, agora - antes, agora); else if (liso > passo) atrasarFesta(vv, rep, liso - passo, agora); antes = agora;
      const t = ms / dur; tempo.setValue(t); aoPasso?.(t);
      try { cena.ir(t); ren.render(cena.cena, cena.camera); gl.endFrameEXP(); } catch { desiste(); return; }
      // os nomes acompanham as cabeças; depois do lance, saem para dar lugar ao grito
      for (const l of lugares) { const p = t < rot.tGol + 250 / dur ? cena.nome(l.k) : null; l.o.setValue(p ? 1 : 0); if (p) l.p.setValue({x: p[0] * larg - 80, y: p[1] * alt - 20}); }
      if (t < 1) laco.current = requestAnimationFrame(anda);
    };
    anda(performance.now());
  };
  return (
    <View style={StyleSheet.absoluteFill}>
      <GLView style={{width: larg, height: alt}} msaaSamples={PixelRatio.get() >= 3 ? 2 : 4} onContextCreate={abre} />
      {lugares.map(l => (
        <Animated.View key={l.k} style={[estilos.nome, {opacity: l.o, transform: [{translateX: l.p.x}, {translateY: l.p.y}]}]}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1} style={estilos.txt}>{nomes[l.k]}</Text>
        </Animated.View>
      ))}
    </View>
  );
}
const estilos = StyleSheet.create({
  nome: {position: "absolute", left: 0, top: 0, width: 160, height: 20, justifyContent: "flex-end", alignItems: "center"},
  txt: {fontFamily: titulo(700), fontSize: 14, lineHeight: 17, letterSpacing: 0.3, color: "#fff", textShadowColor: "rgba(0,0,0,.85)", textShadowOffset: {width: 0, height: 0}, textShadowRadius: 3}
});
