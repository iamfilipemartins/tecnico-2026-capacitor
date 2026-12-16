// Uma carreira do começo: escolher o clube, ler as regras, jogar a 1ª rodada e ver o jogo continuar depois de fechar e abrir.
import {expect, test} from "@playwright/test";
import {MARCA} from "../src/marca-padrao.js";

test("nome e proposta do jogo na escolha de clube", async ({page}) => {
  await page.goto("./");
  await expect(page).toHaveTitle(MARCA.nome);
  await expect(page.locator("#tNome")).toHaveText(MARCA.nome);
  await expect(page.locator("#topo")).toContainText(MARCA.chamada);
  await expect(page.getByText(MARCA.intro)).toBeVisible();
});

test("escolher clube, jogar a rodada 1 e retomar depois de recarregar", async ({page}) => {
  const erros = [];
  page.on("pageerror", e => erros.push(e.message));
  await page.goto("./");
  await expect(page.locator(".cb")).toHaveCount(40);

  await page.locator('.cb[data-c="TEM"]').click();
  await expect(page.locator("#comecar")).toHaveText("Começar com Tempestade");
  await page.locator("#comecar").click();
  await page.locator("#regrasOk").click();
  await expect(page.locator("#tNome")).toHaveText("Tempestade");
  await expect(page.locator("#jogar")).toContainText("rodada 1");

  await page.locator("#jogar").click();          // começa ao vivo
  await page.locator("#vivoPular").click();      // pula para o fim
  await expect(page.locator("#jogar")).toBeEnabled();
  await page.locator("#jogar").click();          // volta para a preparação
  await expect(page.locator("#jogar")).toContainText("rodada 2");

  await page.waitForTimeout(800);                // o salvamento automático roda logo depois
  await page.reload();
  await expect(page.locator("#tNome")).toHaveText("Tempestade");
  await expect(page.locator("#jogar")).toContainText("rodada 2");
  expect(erros).toEqual([]);
});

test("o botão de salvar avisa que o jogo foi salvo", async ({page}) => {
  await page.goto("./");
  await page.locator(".cb").nth(25).click();
  await page.locator("#comecar").click();
  await page.locator("#regrasOk").click();
  await page.locator("#salvarRap").click();
  await expect(page.locator("#salvoToast")).toBeVisible();
});
