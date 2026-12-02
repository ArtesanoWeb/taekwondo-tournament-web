import { expect, type Page, test } from "@playwright/test";

// Exhibition brackets in the tournament of the demo data that is being played («Copa de Prueba
// 2026»): its two champions without a fight are the candidates. Each project (phone and PC) draws
// its own brackets, with names that don't repeat between runs.

const API_URL = process.env.E2E_API_URL ?? "http://localhost:8001";

test.describe.configure({ mode: "serial" });

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Usuario").fill("admin");
  await page.getByLabel("Contraseña").fill("admin");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

/** Draws an exhibition with every candidate from the tournament's admin page, and opens it. */
async function drawExhibition(page: Page, tournamentId: number, name: string) {
  await page.goto(`/admin/torneos/${tournamentId}`);
  await page.getByRole("button", { name: "Nueva exhibición" }).click();
  const form = page.getByRole("dialog", { name: "Nueva exhibición" });
  const checkboxes = form.getByRole("checkbox");
  await expect(checkboxes).toHaveCount(2);
  for (const checkbox of await checkboxes.all()) await checkbox.check();
  await form.getByLabel("Nombre (opcional)").fill(name);
  await form.getByRole("button", { name: "Sortear la llave" }).click();
  const confirm = page.getByRole("dialog", { name: "¿Sortear la exhibición?" });
  await expect(confirm).toContainText(name);
  await expect(confirm).toContainText("2 atletas");
  await confirm.getByRole("button", { name: "Sí, sortear" }).click();
  await expect(page).toHaveURL(/\/admin\/exhibiciones\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test.describe("llaves de exhibición", () => {
  let tournamentId = 0;
  let suffix = "";

  test.beforeAll(async ({ request }, testInfo) => {
    suffix = `${testInfo.project.name} ${Date.now() % 100000}`;
    const tournaments = await (
      await request.get(`${API_URL}/api/v1/tournaments`)
    ).json();
    tournamentId = tournaments.find(
      (tournament: { name: string }) =>
        tournament.name === "Copa de Prueba 2026",
    ).id;
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("sortear, anotar con 2 rounds y verla en el sitio público", async ({
    page,
  }) => {
    const name = `Exhibición ${suffix}`;
    await drawExhibition(page, tournamentId, name);

    // Two athletes: a single match, won with 2 rounds.
    for (const round of [1, 2]) {
      await page.getByRole("button", { name: /^Anotar: / }).click();
      const score = page.getByRole("dialog", { name: /^Anotar / });
      await expect(score).toContainText("Al mejor de 3");
      await score.locator("input[name=red]").fill("9");
      await score.locator("input[name=blue]").fill("4");
      await score
        .getByRole("button", { name: `Guardar round ${round}` })
        .click();
      await page
        .getByRole("dialog", { name: `¿Guardar el round ${round}?` })
        .getByRole("button", { name: "Sí, guardar" })
        .click();
      if (round === 1) {
        await expect(
          score.getByRole("button", { name: "Guardar round 2" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
      }
    }
    await expect(
      page.getByRole("region", { name: "Ganador de la exhibición" }),
    ).toBeVisible();
    // With a round scored it can't be deleted anymore.
    await expect(
      page.getByRole("button", { name: "Borrar exhibición" }),
    ).toHaveCount(0);

    await page.goto(`/torneos/${tournamentId}`);
    await page.getByRole("link", { name: new RegExp(name) }).click();
    await expect(page).toHaveURL(/\/exhibiciones\/\d+$/);
    await expect(
      page.getByRole("region", { name: "Ganador de la exhibición" }),
    ).toBeVisible();
  });

  test("finalizar con combates por jugar: dice qué falta, sin confirmar", async ({
    page,
  }) => {
    await page.goto(`/admin/torneos/${tournamentId}`);
    await page.getByRole("button", { name: "Finalizar torneo" }).click();
    const alert = page.getByRole("alertdialog", {
      name: "No se puede finalizar el torneo",
    });
    await expect(alert).toContainText("con combates por jugar");
    await expect(alert).toContainText("Cadete · Masculino · 41.1–45 kg");
    await expect(
      page.getByRole("button", { name: "Sí, finalizar" }),
    ).toBeHidden();
    await alert.getByRole("button", { name: "Aceptar" }).click();
    await expect(alert).toBeHidden();
  });

  test("borrar una exhibición sin rounds", async ({ page }) => {
    const name = `Para borrar ${suffix}`;
    await drawExhibition(page, tournamentId, name);

    await page.getByRole("button", { name: "Borrar exhibición" }).click();
    await page
      .getByRole("dialog", { name: `¿Borrar «${name}»?` })
      .getByRole("button", { name: "Sí, borrar" })
      .click();
    await expect(page).toHaveURL(new RegExp(`/admin/torneos/${tournamentId}$`));
    await expect(
      page.getByRole("link", { name: new RegExp(name) }),
    ).toHaveCount(0);
  });
});
