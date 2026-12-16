// Uma partida ao vivo no app (export web), com o relógio da página nas mãos do teste (page.clock): começar o jogo, pausar
// (o relógio para), fazer uma substituição, mudar a velocidade, chegar ao intervalo, começar o 2º tempo e ouvir o apito
// final. Lesões e goleiro expulso, se acontecerem, são resolvidos no painel de trocas. Nenhum erro no console.
import {expect, test} from "@playwright/test";

/** o minuto e a situação do painel de LED ("Tempestade 0, Minuano 1 · pausado, 12 minutos") */
async function painel(page) {
  const r = await page.getByTestId("vivoLed").getAttribute("aria-label");
  return {r, m: Number(/, (\d+) minutos$/.exec(r)?.[1] ?? NaN)};
}
/** o texto de um botão que pode não estar na tela ("" se não está) */
const texto = async (page, id) => (await page.getByTestId(id).count()) ? await page.getByTestId(id).textContent() : "";
/** troca obrigatória (lesão, goleiro expulso): escolhe no painel e segue */
async function resolverPendencia(page) {
  for (const sel of ['[data-testid^="troca-entra-"]', '[data-testid^="troca-entrag-"]', '[data-testid^="troca-gol-"]', '[data-testid="vivoSem"]', '[data-testid="vivoSemGol"]']) {
    const l = page.locator(sel).first();
    if (await l.count()) { await l.click(); await page.clock.runFor(50); return true; }
  }
  return false;
}
/** anda o relógio até a condição valer, resolvendo as trocas obrigatórias pelo caminho */
async function andarAte(page, cond, passo = 500) {
  for (let i = 0; i < 200; i++) {
    if (await cond()) return;
    if (await page.getByText("Escolha quem entra no painel de trocas.").count()) {
      await resolverPendencia(page);
      if ((await texto(page, "vivoSeguir")) === "Continuar") await page.getByTestId("vivoSeguir").click();
    }
    await page.clock.runFor(passo);
  }
  throw new Error("o relógio não chegou lá");
}

test("partida ao vivo: pausa, troca, velocidade, intervalo e apito final", async ({page}) => {
  const erros = [];
  page.on("pageerror", e => erros.push(e.message));
  page.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  await page.clock.install();
  await page.goto("./");
  await page.getByTestId("clube-TEM").click();
  await page.getByTestId("comecar").click();
  await page.getByTestId("regrasOk").click();
  await expect(page.getByTestId("jogar")).toContainText("rodada 1");

  // daqui em diante o tempo só anda quando o teste manda
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByTestId("jogar").click();
  await page.clock.runFor(100);                                      // o Jogar espera um quadro antes de começar
  await expect(page.getByTestId("vivoPausa")).toHaveText("Pausar");
  await expect(page.getByTestId("vivoVel")).toHaveText("1x");
  await expect(page.getByTestId("salvarRap")).toHaveCount(0);       // sem o Salvar na partida ao vivo

  // 1x: um minuto a cada 0,25 s
  await andarAte(page, async () => (await painel(page)).m >= 8, 250);
  await page.getByTestId("vivoPausa").click();
  await expect(page.getByTestId("vivoSeguir")).toHaveText("Continuar");
  const parado = await painel(page);
  expect(parado.r).toContain("pausado");
  await page.clock.runFor(5000);
  expect((await painel(page)).m).toBe(parado.m);                     // pausado, o relógio não anda

  // substituição: o painel de trocas abre com quem sai já escolhido; entra o primeiro do banco, e a troca vai para os lances
  const feitas = Number(/(\d)\/5/.exec(await texto(page, "vivoTrocas"))[1]);   // uma lesão antes pode ter gastado uma
  await page.getByTestId("vivoTrocas").click();
  await expect(page.getByTestId("vivoTroca")).toBeVisible();
  await page.locator('[data-testid^="troca-entra-"]').first().click();
  await expect(page.getByTestId("vivoTrocas")).toHaveText(`Trocas ${feitas + 1}/5`);
  const lance = `[aria-label^="${parado.m}', substituição: entrou "]`;
  await expect(page.getByTestId("vivoBox").locator(lance)).toHaveCount(1);

  // velocidade: 2x e 4x
  await page.getByTestId("vivoVel").click();
  await expect(page.getByTestId("vivoVel")).toHaveText("2x");
  await page.getByTestId("vivoVel").click();
  await expect(page.getByTestId("vivoVel")).toHaveText("4x");

  // continua até o intervalo (4x: um minuto a cada 62,5 ms)
  await page.getByTestId("vivoSeguir").click();
  await expect(page.getByTestId("vivoPausa")).toBeVisible();
  await page.clock.runFor(625);
  expect((await painel(page)).m).toBeGreaterThanOrEqual(parado.m + 8);
  await andarAte(page, async () => (await texto(page, "vivoSeguir")) === "Começar 2º tempo");
  expect((await painel(page)).r).toContain("intervalo, 45 minutos");
  await page.clock.runFor(3000);
  expect((await painel(page)).m).toBe(45);                           // no intervalo, o relógio espera

  // 2º tempo até o apito final: o resumo da rodada, com a troca nos lances e nas escalações
  await page.getByTestId("vivoSeguir").click();
  await andarAte(page, async () => (await page.getByTestId("jogar").count()) > 0);
  await expect(page.getByTestId("jogar")).toHaveText("Siga para a próxima rodada");
  await expect(page.getByTestId("rodada-placar")).toBeVisible();
  await expect(page.getByTestId("rodada-placar").locator(lance)).toHaveCount(1);
  await expect(page.getByTestId("eventos-jogo")).toBeVisible();
  expect(erros).toEqual([]);
});
