// Raiz do app: carrega as fontes e o jogo salvo no aparelho, com a tela de abertura até tudo estar pronto
import {useEffect, useState} from "react";
import {Stack} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import {useFonts} from "expo-font";
import {StatusBar} from "expo-status-bar";
import {SafeAreaProvider} from "react-native-safe-area-context";
import {FONTES, useCores} from "../src/tema";
import {abrirSalvo} from "../src/jogo";
import {plataforma} from "../src/plataforma";
import {Toasts} from "../src/componentes";

SplashScreen.preventAutoHideAsync().catch(() => {});
let iniciado = false;

export default function Raiz() {
  const [fontes, erroFontes] = useFonts(FONTES), [lido, setLido] = useState(iniciado), c = useCores();
  useEffect(() => {
    if (iniciado) return;
    iniciado = true;
    void plataforma.iniciarApp(() => { abrirSalvo(); setLido(true); });
  }, []);
  const pronto = (fontes || !!erroFontes) && lido;
  useEffect(() => { if (pronto) SplashScreen.hideAsync().catch(() => {}); }, [pronto]);
  if (!pronto) return null;
  return (
    <SafeAreaProvider>
      {/* texto claro sobre o cabeçalho verde */}
      <StatusBar style="light" />
      <Stack screenOptions={{headerShown: false, contentStyle: {backgroundColor: c.campo1}}} />
      <Toasts />
    </SafeAreaProvider>
  );
}
