// Uma carreira do começo no app (export web): escolher o clube, ler as regras, jogar a 1ª rodada (ao vivo, pulando para o
// fim), passar por todas as abas e ver o jogo continuar depois de recarregar. Nenhum erro no console.
import {expect, test} from "@playwright/test";

test("escolher clube, jogar a rodada 1, abrir as abas e retomar depois de recarregar", async ({page}) => {
  const erros = [];
  page.on("pageerror", e => erros.push(e.message));
  page.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  await page.goto("./");
  await expect(page.locator('[data-testid^="clube-"]')).toHaveCount(40);

  await page.getByTestId("clube-TEM").click();
  await expect(page.getByTestId("comecar")).toHaveText("Começar com Tempestade");
  await page.getByTestId("comecar").click();
  await page.getByTestId("regrasOk").click();
  await expect(page.getByText("Tempestade").first()).toBeVisible();
  await expect(page.getByTestId("jogar")).toContainText("rodada 1");

  await page.getByTestId("jogar").click();                 // a rodada começa ao vivo
  await expect(page.getByTestId("vivoPlacar")).toBeVisible();
  await page.getByTestId("vivoPular").click();             // pula para o fim: o resto é simulado na hora
  await expect(page.getByTestId("jogar")).toHaveText("Siga para a próxima rodada");
  await expect(page.getByTestId("resultados")).toBeVisible();
  await page.getByTestId("jogar").click();                 // volta para a preparação
  await expect(page.getByTestId("jogar")).toContainText("rodada 2");

  for (const aba of ["cal", "merc", "tab", "car", "esc"]) {
    await page.getByTestId(`aba-${aba}`).click();
    await expect(page.getByTestId(`aba-${aba}`)).toHaveAttribute("aria-selected", "true");
  }

  await page.waitForTimeout(800);                          // a gravação no aparelho espera um pouco
  await page.reload();
  await expect(page.getByTestId("jogar")).toContainText("rodada 2");
  expect(erros).toEqual([]);
});
