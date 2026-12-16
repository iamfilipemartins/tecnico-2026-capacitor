// Armazém do app (Android e iOS): cada chave é um arquivo de texto na pasta "jogos" dos documentos do app, como no app
// Capacitor que este substituiu (o mesmo caminho e o mesmo nome de arquivo: instalado por cima dele, com o mesmo
// identificador, o app novo acha os jogos salvos do antigo).
// O jogo lê tudo para a memória ao abrir e grava em segundo plano, uma gravação por vez. Cada gravação vai primeiro para
// um arquivo .tmp, que só depois substitui o anterior: um app fechado no meio nunca estraga o jogo salvo.
import {Directory, File, Paths} from "expo-file-system";
import type {Armazem} from "@jogo/motor/plataforma";

const PASTA = new Directory(Paths.document, "jogos");
const mem = new Map<string, string>(), pend = new Map<string, string | null>();
let timer: ReturnType<typeof setTimeout> | undefined, fila = Promise.resolve();
const nomeDe = (k: string) => `${encodeURIComponent(k)}.txt`;

export const armazem: Armazem = {
  getItem: k => mem.get(k) ?? null,
  setItem: (k, v) => { v = String(v); mem.set(k, v); pend.set(k, v); agendar(); },
  removeItem: k => { mem.delete(k); pend.set(k, null); agendar(); }
};
function agendar() { clearTimeout(timer); timer = setTimeout(gravarPendentes, 400); }

/** grava o que mudou (na ordem); devolve quando terminar */
export function gravarPendentes(): Promise<void> {
  clearTimeout(timer); timer = undefined;
  const xs = [...pend]; pend.clear();
  if (xs.length) fila = fila.then(() => gravar(xs)).catch(e => console.warn("falha ao gravar o jogo", e));
  return fila;
}
async function gravar(xs: [string, string | null][]) {
  if (!PASTA.exists) PASTA.create({intermediates: true, idempotent: true});
  for (const [k, v] of xs) {
    const nome = nomeDe(k), arq = new File(PASTA, nome);
    if (v == null) { if (arq.exists) arq.delete(); continue; }
    const tmp = new File(PASTA, nome + ".tmp");
    if (tmp.exists) tmp.delete();
    tmp.create();
    await tmp.write(v);
    if (arq.exists) arq.delete();
    tmp.rename(nome);
  }
}

/** lê os jogos salvos para a memória. Um .tmp sem o arquivo final é uma gravação que terminou antes de o app fechar (o
 * anterior já tinha sido apagado): vale ele. Um .tmp ao lado do arquivo final é sobra de gravação interrompida. */
export function hidratar() {
  if (!PASTA.exists) return;
  const itens = PASTA.list().filter((x): x is File => x instanceof File), nomes = new Set(itens.map(f => f.name));
  for (const f of itens) {
    const tmp = f.name.endsWith(".txt.tmp"), fim = tmp ? f.name.slice(0, -4) : f.name;
    if (!fim.endsWith(".txt")) continue;
    if (tmp && nomes.has(fim)) { try { f.delete(); } catch (_) {} continue; }
    try {
      const k = decodeURIComponent(fim.slice(0, -4)), v = f.textSync();
      mem.set(k, v);
      if (tmp) pend.set(k, v);
    } catch (_) {}
  }
  void gravarPendentes();
}
