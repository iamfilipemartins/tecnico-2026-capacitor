// Fontes e estilo como no artefato: o texto em Archivo (um pouco condensada) e os títulos em Big Shoulders Display.
// (Um minificador de CSS já juntou "font" e "font-stretch" numa declaração inválida e o texto caiu na fonte padrão.)
import {expect, test} from "@playwright/test";

test("fontes como no artefato", async ({page}) => {
  await page.goto("./");
  await expect(page.locator(".cb")).toHaveCount(40);
  await page.evaluate(() => document.fonts.ready);
  const f = await page.evaluate(() => {
    const b = getComputedStyle(document.body), h = getComputedStyle(document.querySelector("h1"));
    const carregadas = [...document.fonts].filter(x => x.status === "loaded").map(x => x.family.replace(/"/g, ""));
    return {corpo: b.fontFamily, largura: b.fontStretch, titulo: h.fontFamily, carregadas};
  });
  expect(f.corpo).toMatch(/^Archivo\b/);
  expect(f.largura).toBe("92%");
  expect(f.titulo).toMatch(/^"?Big Shoulders Display/);
  expect(f.carregadas).toEqual(expect.arrayContaining(["Archivo", "Big Shoulders Display"]));
});
