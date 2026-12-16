// Plataforma: navegador e artefato do Claude. É o comportamento do artefato: localStorage, download comum do
// navegador e, dentro do Claude, window.claude (banco da conta, arquivos e recarga a quente).
export const nativo = false;

export const armazem = {
  getItem: k => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
  removeItem: k => localStorage.removeItem(k)
};

// sem um jeito próprio de salvar arquivos: o código segue para o download do navegador ou o do Claude
export async function salvarArquivoNativo() { return null; }
export function telaLigada() {}
export function vibrar() {}
export function aoVoltar() {}

export function iniciarApp(start) {
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
