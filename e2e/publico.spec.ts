import { expect, test } from "@playwright/test";

// The public site with the demo data of `npm run seed` (scripts/e2e-api.sh loads it).

test("un torneo en curso: categorías, llave en vivo y detalle de un combate", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Copa de Prueba 2026/ }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Copa de Prueba 2026" }),
  ).toBeVisible();
  await expect(page.getByText("En vivo").first()).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Ranking de clubes/ }),
  ).toBeVisible();

  // Each category with a bracket says how many matches it has left.
  await expect(
    page
      .getByRole("link", { name: /Cadete · 41\.1–45 kg/ })
      .getByText(/^\d+ combates? pendientes?$/),
  ).toBeVisible();

  // Cadete · 41.1–45 kg: 8 athletes and 4 matches played, so there are matches being fought.
  await page.getByRole("link", { name: /Cadete · 41\.1–45 kg/ }).click();
  await expect(page.getByText("Combate en curso").first()).toBeVisible();

  // The draw is random, so the matches are opened one by one: one was won without a fight (its
  // rival didn't show up at the weigh-in) and the others played lists their rounds.
  const matches = page.getByRole("button", { name: /^Ver combate:/ });
  const detail = page.getByRole("dialog");
  let walkovers = 0;
  let fought = 0;
  for (let i = 0; i < (await matches.count()); i++) {
    await matches.nth(i).click();
    await expect(detail).toBeVisible();
    if ((await detail.textContent())?.includes("Ganado sin pelear")) {
      walkovers += 1;
    } else if (
      await detail.getByRole("rowheader", { name: "Round 1" }).isVisible()
    ) {
      await expect(
        detail.getByText(/^Ganó .+, \d rounds a \d\.$/),
      ).toBeVisible();
      fought += 1;
    }
    await detail.getByRole("button", { name: "Cerrar" }).click();
    await expect(detail).toBeHidden();
  }
  expect(walkovers).toBe(1);
  expect(fought).toBeGreaterThan(0);
});

test("un torneo finalizado: podio y ranking de clubes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Copa Invierno 2026/ }).click();
  await page.getByRole("link", { name: /Cadete · 41\.1–45 kg/ }).click();
  await expect(page.getByText("Campeón")).toBeVisible();

  await page.goBack();
  await page.getByRole("link", { name: /Ranking de clubes/ }).click();
  await expect(page.getByText("Ranking final del torneo.")).toBeVisible();
  await expect(page.getByText(/^Puntos: Oro 7 · Plata 3/)).toBeVisible();
  const clubs = page.getByRole("listitem").filter({ hasText: "puntos" });
  await expect(clubs.first()).toContainText("7");
});

test("un torneo con inscripciones abiertas: solo la fecha límite", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Torneo de Primavera 2027/ }).click();

  await expect(page.getByText("Inscripciones abiertas hasta el")).toBeVisible();
  await expect(
    page.getByText(
      "Las categorías con sus inscritos se publican al cerrar las inscripciones.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Ranking de clubes/ }),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Cadete/ })).toHaveCount(0);
});

test("un torneo en pesaje: categorías con sus inscritos, sin llave", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Copa en Pesaje 2026/ }).click();

  await expect(page.getByText(/se está pesando a los inscritos/)).toBeVisible();
  await expect(page.getByText("Fecha del torneo")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Cadete · 41\.1–45 kg.*4 inscritos/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Cadete · 41\.1–45 kg/ }).click();
  await expect(page.getByText(/La llave se sortea al empezar/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "4 inscritos" }),
  ).toBeVisible();
  // Each one's weigh-in (the API never sends the kilos): the one over the limit at the first one still
  // shows as not weighed until there's a result.
  await expect(page.getByText("Habilitado")).toHaveCount(2);
  await expect(page.getByText("Sin pesar")).toHaveCount(2);
});

test("categorías sin llave: campeón sin pelea y Festival", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Copa de Prueba 2026/ }).click();

  // A single registrant who passed the weigh-in: champion without a fight.
  await page.getByRole("link", { name: /Junior · Más de 63 kg/ }).click();
  const champion = page.getByRole("region", { name: "Campeón sin pelea" });
  await expect(champion).toBeVisible();
  await expect(champion).toContainText("único inscrito de la categoría");
  await page.goBack();

  // Festival: never a bracket, just who takes part.
  await page.getByRole("link", { name: /Festival · Todos los pesos/ }).click();
  await expect(page.getByText(/Festival no tiene llave/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "3 inscritos" }),
  ).toBeVisible();
  await expect(page.getByText("No se pesa (Festival)")).toHaveCount(3);
});

test("el reglamento, desde el encabezado", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Reglamento" }).first().click();
  await expect(page).toHaveURL(/\/reglamento$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Reglamento" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Cómo se gana un combate" }),
  ).toBeVisible();
});
