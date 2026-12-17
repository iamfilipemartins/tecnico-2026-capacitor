// Acessibilidade no app (export web): o axe-core confere cada tela de uma carreira do começo, como o leitor de tela as
// encontra: a escolha do clube, as regras, a partida ao vivo (pausada) e o painel de trocas, o resumo da rodada, as abas
// (com o seletor aberto e a ficha de um jogador) e as estratégias. As regras conferidas são as de nome e papel: botões,
// links, imagens e campos com nome, listas, e os atributos ARIA (papéis, estados e quem pode ter cada um). O contraste
// fica de fora: as cores são as da versão web (ver o relatório da fase 5).
import {expect, test} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const REGRAS = [
  "button-name", "link-name", "image-alt", "role-img-alt", "svg-img-alt", "input-button-name", "label", "select-name", "list", "listitem",
  "aria-allowed-attr", "aria-allowed-role", "aria-command-name", "aria-dialog-name", "aria-hidden-body", "aria-hidden-focus",
  "aria-input-field-name", "aria-meter-name", "aria-progressbar-name", "aria-prohibited-attr", "aria-required-attr",
  "aria-required-children", "aria-required-parent", "aria-roles", "aria-toggle-field-name", "aria-tooltip-name",
  "aria-valid-attr", "aria-valid-attr-value", "nested-interactive", "empty-heading", "duplicate-id-aria"
];

/** roda o axe na tela como está; as falhas (regra, quantos e os primeiros alvos) entram na lista do teste */
async function conferir(page, tela, falhas) {
  await page.waitForTimeout(400);                          // a tela termina de desenhar (abas, folhas e animações curtas)
  const r = await new AxeBuilder({page}).withRules(REGRAS).analyze();
  for (const v of r.violations) falhas.push(`${tela}: ${v.id} ×${v.nodes.length} (${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")})`);
}

test("as telas passam no axe: nomes, papéis, estados e atributos ARIA", async ({page}) => {
  test.setTimeout(180_000);
  const falhas = [], erros = [];
  page.on("pageerror", e => erros.push(e.message));

  await page.goto("./");
  await expect(page.locator('[data-testid^="clube-"]')).toHaveCount(40);
  await conferir(page, "escolha do clube", falhas);
  await page.getByTestId("clube-TEM").click();
  await expect(page.getByTestId("clube-TEM")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("inicio-abrir").click();
  await conferir(page, "escolha do clube, clube marcado e jogos salvos abertos", falhas);

  await page.getByTestId("comecar").click();
  await expect(page.getByTestId("regrasOk")).toBeVisible();
  await conferir(page, "regras", falhas);
  await page.getByTestId("regrasOk").click();
  await expect(page.getByTestId("jogar")).toContainText("rodada 1");

  // a partida ao vivo, pausada logo no começo, e o painel de trocas
  await page.getByTestId("jogar").click();
  await expect(page.getByTestId("vivoPlacar")).toBeVisible();
  if (await page.getByTestId("vivoPausa").count()) await page.getByTestId("vivoPausa").click();
  await expect(page.getByTestId("vivoTrocas")).toBeVisible();
  await conferir(page, "partida ao vivo", falhas);
  await page.getByTestId("vivoTrocas").click();
  await conferir(page, "painel de trocas", falhas);
  await page.getByTestId("estVivo").click();               // o seletor da estratégia ao vivo (uma folha com as opções)
  await expect(page.getByTestId("estVivo-op-0")).toBeVisible();
  await conferir(page, "estratégia ao vivo (seletor aberto)", falhas);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("estVivo-op-0")).toHaveCount(0);

  // o resumo da rodada
  await page.getByTestId("vivoPular").click();
  await expect(page.getByTestId("resultados")).toBeVisible();
  await conferir(page, "resumo da rodada", falhas);
  await page.getByTestId("jogar").click();
  await expect(page.getByTestId("jogar")).toContainText("rodada 2");

  // as abas
  for (const aba of ["esc", "cal", "merc", "tab", "car"]) {
    await page.getByTestId(`aba-${aba}`).click();
    await expect(page.getByTestId(`aba-${aba}`)).toHaveAttribute("aria-selected", "true");
    await conferir(page, `aba ${aba}`, falhas);
  }
  await page.getByTestId("aba-esc").click();
  await page.getByTestId("esc-form").click();
  await expect(page.getByTestId("esc-form-op-0")).toBeVisible();
  await conferir(page, "escalação (seletor da formação aberto)", falhas);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("esc-form-op-0")).toHaveCount(0);

  await page.getByTestId("aba-merc").click();
  await page.locator('[data-testid^="merc-jog-"]').first().click();
  await page.getByTestId("merc-ficha").click();
  await expect(page.getByTestId("ficha")).toBeVisible();
  await conferir(page, "ficha do jogador", falhas);
  await page.getByTestId("ficha-fechar").click();

  await page.getByTestId("aba-tab").click();
  for (const div of ["B", "C"]) {
    await page.getByTestId(`tab-div-${div}`).click();
    await conferir(page, `tabela ${div === "C" ? "da Copa" : "da Série B"}`, falhas);
  }

  expect(falhas, "violações do axe").toEqual([]);
  expect(erros).toEqual([]);
});
