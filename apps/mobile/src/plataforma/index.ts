// Plataforma do app React Native (contrato em packages/motor/src/plataforma.ts): arquivos do app, menu de compartilhar,
// tela ligada, vibração e botão voltar do Android
import {AppState, BackHandler, Platform} from "react-native";
import {File, Paths} from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Haptics from "expo-haptics";
import {activateKeepAwakeAsync, deactivateKeepAwake} from "expo-keep-awake";
import type {ConteudoArquivo, Plataforma} from "@jogo/motor/plataforma";
import {armazem, gravarPendentes, hidratar} from "./armazem";

const nativo = Platform.OS !== "web";
let acordado = false, voltar: (() => boolean) | null = null;

export const plataforma = {
  nativo,
  armazem,
  async salvarArquivoNativo(nome: string, conteudo: ConteudoArquivo) {
    if (!nativo) return null;
    try {
      const arq = new File(Paths.cache, nome);
      if (arq.exists) arq.delete();
      arq.create();
      await arq.write(await conteudo.text());
      await Sharing.shareAsync(arq.uri, {dialogTitle: "Guardar o jogo", mimeType: "application/json", UTI: "public.json"});
      return `Arquivo “${nome}” pronto: ele foi para onde você escolheu (Arquivos, Drive, WhatsApp…).`;
    } catch (_) {
      return "Não deu para gerar o arquivo agora. O jogo ficou na lista de jogos salvos.";
    }
  },
  telaLigada(on: boolean) {
    if (!nativo || on === acordado) return;
    acordado = on;
    if (on) activateKeepAwakeAsync("jogo").catch(() => {}); else deactivateKeepAwake("jogo").catch(() => {});
  },
  vibrar() { if (nativo) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); },
  aoVoltar(fn: () => boolean) { voltar = fn; },
  iniciarApp(start: (dados: Record<string, unknown>) => void) {
    hidratar();
    // foi para segundo plano: grava na hora o que estava esperando
    AppState.addEventListener("change", s => { if (s !== "active") void gravarPendentes(); });
    // voltar do Android: fecha o que está por cima; sem nada para fechar, segue o padrão (navegação ou sair)
    if (Platform.OS === "android") BackHandler.addEventListener("hardwareBackPress", () => !!(voltar && voltar()));
    start({});
  }
} satisfies Plataforma;
