// A marca deste jogo: nome, chamada e introdução. Sem dependências, para a build (vite.config.js) e o desenho da tela
// de abertura (scripts/gerar-icones.mjs) também lerem daqui. Uma versão com outra base pode trocar cada campo em
// NOMES.jogo (src/marca.js, docs/DADOS.md).
export const MARCA = {
  nome: "Burro ou Gênio",
  arquivo: "Burro ou Genio",  // nome do arquivo do jogo salvo (sem acentos)
  chamada: "Burro ou gênio? Quem decide é o placar.",
  intro: "Na arquibancada, técnico só tem dois nomes: burro, quando perde, e gênio, quando ganha. Assuma um clube, cumpra as metas da diretoria e faça sucesso em cada time por onde passar. Se for demitido, aceite um convite e recomece."
};
