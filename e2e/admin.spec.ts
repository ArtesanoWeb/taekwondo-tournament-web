import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";

// A tournament's whole life in the admin, step by step: create it, create two athletes, set the
// deadline and open the registration, register them, move to the weigh-in and weigh them (one at a
// second weigh-in), start it
// (which draws the bracket) and score the final. Each project (phone and
// PC) creates its own data, with names that don't repeat between runs.

const API_URL = process.env.E2E_API_URL ?? "http://localhost:8001";

test.describe.configure({ mode: "serial" });

/** Calls to the API as the admin, for the steps the test doesn't go through on screen. */
async function adminApi(request: APIRequestContext) {
  const login = await request.post(`${API_URL}/api/v1/auth/login`, {
    form: { username: "admin", password: "admin" },
  });
  const { access_token } = await login.json();
  return async (
    method: "get" | "post" | "put",
    path: string,
    data?: object,
  ) => {
    const response = await request[method](`${API_URL}/api/v1${path}`, {
      headers: { Authorization: `Bearer ${access_token}` },
      data,
    });
    expect(response.ok(), `${method} ${path}`).toBe(true);
    return response.json();
  };
}

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Usuario").fill("admin");
  await page.getByLabel("Contraseña").fill("admin");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

test.describe("ciclo de un torneo en el admin", () => {
  let suffix = "";
  let tournamentId = 0;
  let categoryId = 0;
  const athletes = ["", ""];

  test.beforeAll(({}, testInfo) => {
    suffix = `${testInfo.project.name} ${Date.now() % 100000}`;
    athletes[0] = `Ana Rojas ${suffix}`;
    athletes[1] = `Bea Vargas ${suffix}`;
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("crear el torneo, con todos los datos en la confirmación", async ({
    page,
  }) => {
    await page.goto("/admin/torneos/nuevo");
    await page.getByLabel("Nombre").fill(`Copa E2E ${suffix}`);
    await page.getByLabel("Fecha").fill("2027-03-01");
    await page.getByLabel("Lugar").fill("Coliseo de prueba");
    await page.getByRole("button", { name: "Crear torneo" }).click();

    const confirm = page.getByRole("dialog", { name: "¿Crear el torneo?" });
    await expect(confirm).toContainText(`Copa E2E ${suffix}`);
    await expect(confirm).toContainText("1 de marzo de 2027");
    await confirm.getByRole("button", { name: "Sí, crear" }).click();

    await expect(page).toHaveURL(/creado=\d+/);
    tournamentId = Number(new URL(page.url()).searchParams.get("creado"));
  });

  test("crear dos atletas (uno desde el formulario, con su cinturón)", async ({
    page,
    request,
  }) => {
    await page.goto("/admin/atletas");
    await page.getByRole("button", { name: "Nuevo atleta" }).click();
    const form = page.getByRole("dialog", { name: "Nuevo atleta" });
    await form.getByLabel("Nombre completo").fill(athletes[0]);
    await form.getByLabel("Fecha de nacimiento").fill("2013-05-10");
    await form.getByLabel("Género").selectOption({ label: "Femenino" });
    await form.getByTitle("6.º Kup").click();
    await form.getByLabel("Peso (kg)").fill("44");
    await form.getByLabel("Club").selectOption({ index: 1 });
    await form.getByRole("button", { name: "Guardar" }).click();

    const confirm = page.getByRole("dialog", { name: "¿Crear el atleta?" });
    await expect(confirm).toContainText(athletes[0]);
    await expect(confirm).toContainText("6.º Kup");
    await expect(confirm).toContainText("44 kg");
    await confirm.getByRole("button", { name: "Sí, crear" }).click();
    await expect(form).toBeHidden();

    // The second one straight through the API: the form was already covered.
    const login = await request.post(`${API_URL}/api/v1/auth/login`, {
      form: { username: "admin", password: "admin" },
    });
    const { access_token } = await login.json();
    const clubs = await (await request.get(`${API_URL}/api/v1/clubs`)).json();
    const created = await request.post(`${API_URL}/api/v1/athletes`, {
      headers: { Authorization: `Bearer ${access_token}` },
      data: {
        name: athletes[1],
        birth_date: "2013-08-20",
        gender: "female",
        grade: "kup_6",
        weight_kg: 43.5,
        club_id: clubs.at(-1).id,
      },
    });
    expect(created.ok()).toBe(true);
  });

  test("cambiar los puntos del ranking en preparación", async ({ page }) => {
    await page.goto(`/admin/torneos/${tournamentId}`);
    const card = page.getByRole("region", {
      name: "Puntos del ranking de clubes",
    });
    await card.getByRole("button", { name: "Editar" }).click();
    const form = page.getByRole("dialog", { name: "Cambiar los puntos" });
    await form.getByRole("textbox", { name: /^Oro/ }).fill("10");
    await form.getByRole("button", { name: "Guardar" }).click();
    const confirm = page.getByRole("dialog", { name: "¿Guardar los puntos?" });
    await expect(confirm).toContainText("10");
    await confirm.getByRole("button", { name: "Sí, guardar" }).click();
    await expect(form).toBeHidden();
    await expect(card.getByRole("definition").first()).toHaveText("10");
  });

  test("estructura de categorías: vista previa y guardar", async ({
    page,
    request,
  }) => {
    // Poomsae minimums have no screen: saving the structure must not erase them.
    const api = await adminApi(request);
    const path = `/tournaments/${tournamentId}/category-structure`;
    const structure = await api("get", path);
    structure.grade_groups[0].poomsae_min_gold = 8.5;
    await api("put", path, {
      grade_groups: structure.grade_groups,
      age_divisions: structure.age_divisions.slice(1),
    });
    const sparring = await api(
      "get",
      `/categories?tournament_id=${tournamentId}&discipline=sparring`,
    );

    await page.goto(`/admin/torneos/${tournamentId}`);
    // Only the sparring ones are listed and counted.
    await expect(
      page.getByRole("region", { name: "Estructura de categorías" }),
    ).toContainText(`${sparring.length} categorías`);
    await expect(page.locator('a[href^="/admin/categorias/"]')).toHaveCount(
      sparring.length,
    );
    await page
      .getByRole("region", { name: "Estructura de categorías" })
      .getByRole("link", { name: "Editar" })
      .click();
    await expect(page).toHaveURL(/\/estructura$/);
    const save = page.getByRole("button", { name: "Guardar estructura" });
    await expect(save).toBeDisabled();

    // What can't be read is said before asking the API.
    const firstName = page.getByLabel("Nombre").first();
    const male = page.getByLabel("Pesos masculino (kg)").first();
    const original = await male.inputValue();
    await male.fill(`${original}, 99.05`);
    await page.getByRole("button", { name: "Ver vista previa" }).click();
    await expect(page.getByText(/«99\.05» no es un peso/)).toBeVisible();
    await male.fill(original);

    // A new name keeps the same categories: the preview says how many, then it saves.
    const name = await firstName.inputValue();
    await firstName.fill(`${name} E2E`);
    await page.getByRole("button", { name: "Ver vista previa" }).click();
    await expect(
      page.getByText(
        `Estructura válida: quedarían ${sparring.length} categorías (ahora ${sparring.length}`,
      ),
    ).toBeVisible();
    await save.click();
    await page
      .getByRole("dialog", { name: "¿Guardar la estructura?" })
      .getByRole("button", { name: "Sí, guardar" })
      .click();
    await expect(page).toHaveURL(new RegExp(`/admin/torneos/${tournamentId}$`));
    const saved = await api("get", path);
    expect(saved.grade_groups[0]).toMatchObject({
      name: `${name} E2E`,
      poomsae_min_gold: 8.5,
    });
  });

  test("áreas: crear, editar y borrar", async ({ page }) => {
    await page.goto(`/admin/torneos/${tournamentId}`);
    const card = page.getByRole("region", { name: "Áreas de competición" });
    // Every tournament is born with two.
    await expect(card).toContainText("2 áreas");
    await expect(card).toContainText("categorías sin área");
    await card.getByRole("link", { name: "Editar" }).click();
    await expect(page).toHaveURL(/\/areas$/);

    // A new one, with the name and color proposed.
    await page.getByRole("button", { name: "Nueva área" }).click();
    const form = page.getByRole("dialog", { name: "Nueva área" });
    await expect(form.getByLabel("Nombre")).toHaveValue("Área 3");
    await form.getByText("Morado").click();
    await form.getByRole("button", { name: "Guardar" }).click();
    const create = page.getByRole("dialog", { name: "¿Crear el área?" });
    await expect(create).toContainText("Área 3");
    await expect(create).toContainText("Morado");
    await create.getByRole("button", { name: "Sí, crear" }).click();
    await expect(form).toBeHidden();
    await expect(page.getByRole("heading", { name: "Área 3" })).toBeVisible();

    // A repeated name: the API's error, without losing what was typed.
    await page.getByRole("button", { name: "Editar Área 3" }).click();
    const edit = page.getByRole("dialog", { name: "Editar Área 3" });
    const save = async () => {
      await edit.getByRole("button", { name: "Guardar" }).click();
      await page
        .getByRole("dialog", { name: "¿Guardar los cambios?" })
        .getByRole("button", { name: "Sí, guardar" })
        .click();
    };
    await edit.getByLabel("Nombre").fill("Área 1");
    await save();
    await expect(edit.getByRole("alert")).toBeVisible();
    await expect(edit.getByLabel("Nombre")).toHaveValue("Área 1");
    await edit.getByLabel("Nombre").fill("Tatami central");
    await save();
    await expect(edit).toBeHidden();
    await expect(
      page.getByRole("heading", { name: "Tatami central" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Borrar Tatami central" }).click();
    await page
      .getByRole("dialog", { name: "¿Borrar «Tatami central»?" })
      .getByRole("button", { name: "Sí, borrar" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Tatami central" }),
    ).toHaveCount(0);
    await expect(page.getByRole("heading", { name: /^Área \d$/ })).toHaveCount(
      2,
    );
  });

  test("áreas: repartir por división y cambiar una categoría suelta", async ({
    page,
  }) => {
    await page.goto(`/admin/torneos/${tournamentId}/areas`);
    const division = page.getByRole("combobox", {
      name: "Área de Cadete · Femenino",
      exact: true,
    });
    const row = page.getByRole("listitem").filter({ has: division });
    await division.selectOption({ label: "Área 1" });
    await expect(division).toBeEnabled();
    await expect(division.locator("option:checked")).toHaveText("Área 1");

    // One category on its own goes to the other area: the division is in several.
    await row.getByRole("button", { name: /^Ver categorías/ }).click();
    const single = row
      .getByRole("combobox", { name: /^Área de Cadete · Femenino · / })
      .first();
    await expect(single.locator("option:checked")).toHaveText("Área 1");
    await single.selectOption({ label: "Área 2" });
    await expect(division.locator("option:checked")).toHaveText("Varias áreas");
    await expect(
      page.getByRole("listitem").filter({
        has: page.getByRole("heading", { name: "Área 2", exact: true }),
      }),
    ).toContainText("1 categoría");

    // It was really saved, and the whole division goes back together.
    await page.reload();
    await expect(division.locator("option:checked")).toHaveText("Varias áreas");
    await division.selectOption({ label: "Área 2" });
    await expect(division.locator("option:checked")).toHaveText("Área 2");
  });

  test("fijar la fecha límite y abrir las inscripciones", async ({ page }) => {
    await page.goto(`/admin/torneos/${tournamentId}`);
    // Without a deadline the registration can't be opened.
    await expect(
      page.getByRole("button", { name: "Abrir inscripciones" }),
    ).toBeDisabled();

    await page.getByRole("button", { name: "Fijar" }).click();
    const form = page.getByRole("dialog", { name: "Fijar la fecha límite" });
    await form.getByLabel("Día").fill("2027-02-25");
    await form.getByLabel("Hora (Bolivia)").fill("19:30");
    await form.getByRole("button", { name: "Guardar" }).click();
    const confirm = page.getByRole("dialog", {
      name: "¿Fijar la fecha límite?",
    });
    await expect(confirm).toContainText("25 de febrero de 2027, a las 19:30");
    await confirm.getByRole("button", { name: "Sí, guardar" }).click();
    await expect(form).toBeHidden();
    await expect(page.getByText(/25 de febrero de 2027/)).toBeVisible();

    await page.getByRole("button", { name: "Abrir inscripciones" }).click();
    await page.getByRole("button", { name: "Sí, abrir" }).click();
    await expect(
      page.getByRole("button", { name: "Pasar a Pesaje" }),
    ).toBeVisible();
  });

  test("inscribir a las dos en su categoría", async ({ page, request }) => {
    // The category they fit in, from the API: the admin's list has the ~200 of the structure.
    const api = await adminApi(request);
    const everyone = await api("get", "/athletes");
    const first = everyone.find(
      (candidate: { name: string }) => candidate.name === athletes[0],
    );
    const eligible = await api(
      "get",
      `/athletes/${first.id}/eligible-categories?tournament_id=${tournamentId}`,
    );
    const category = eligible.find(
      (candidate: { discipline: string }) =>
        candidate.discipline === "sparring",
    );
    categoryId = category.id;

    await page.goto(`/admin/categorias/${categoryId}`);
    for (const name of athletes) {
      await page.getByRole("button", { name: "Inscribir atleta" }).click();
      const dialog = page.getByRole("dialog", { name: "Inscribir atleta" });
      // Only who fits the category, as the API decides (`eligible-athletes`).
      await expect(dialog).toContainText(
        "Solo aparecen los atletas que pueden entrar en esta categoría.",
      );
      await dialog.getByLabel("Buscar por nombre o CI").fill(name);
      await dialog
        .getByRole("listitem")
        .filter({ hasText: name })
        .getByRole("button", { name: "Inscribir" })
        .click();
      const confirm = page.getByRole("dialog", {
        name: `¿Inscribir a ${name}?`,
      });
      await expect(confirm).toContainText("Cadete · 41.1–44 kg");
      await confirm.getByRole("button", { name: "Sí, inscribir" }).click();
      await dialog.getByRole("button", { name: "Cerrar" }).click();
      // In the list of registrants: the row with its «Retirar» button.
      await expect(
        page
          .getByRole("listitem")
          .filter({ hasText: name })
          .filter({ has: page.getByRole("button", { name: "Retirar" }) }),
      ).toBeVisible();
    }
  });

  test("pasar a Pesaje y pesarlas", async ({ page }) => {
    await page.goto(`/admin/torneos/${tournamentId}`);
    await page.getByRole("button", { name: "Pasar a Pesaje" }).click();
    await page.getByRole("button", { name: "Sí, pasar a Pesaje" }).click();
    await page.getByRole("link", { name: "Ir al pesaje" }).click();
    await expect(page.getByText("0 de 2 con resultado")).toBeVisible();

    // The first one is over the limit: the dialog asks what to do, then takes a second weight.
    await page.getByRole("button", { name: `Pesar: ${athletes[0]}` }).click();
    const first = page.getByRole("dialog", { name: `Pesar a ${athletes[0]}` });
    await first.getByLabel("Peso (kg)").fill("44,6");
    await expect(first.getByText("No entra en 41.1–44 kg.")).toBeVisible();
    await first.getByRole("button", { name: "Guardar peso" }).click();
    const decide = page.getByRole("dialog", {
      name: `${athletes[0]} no entró`,
    });
    await expect(decide).toContainText("44.6 kg");
    await decide
      .getByRole("button", { name: "Habilitar segundo pesaje" })
      .click();
    const second = page.getByRole("dialog", {
      name: `Segundo pesaje de ${athletes[0]}`,
    });
    await second.getByLabel("Peso (kg)").fill("43.9");
    await expect(second.getByText("Entra en 41.1–44 kg.")).toBeVisible();
    await second.getByRole("button", { name: "Guardar peso" }).click();
    await expect(second).toBeHidden();

    // The second one fits at once.
    await page.getByRole("button", { name: `Pesar: ${athletes[1]}` }).click();
    const other = page.getByRole("dialog", { name: `Pesar a ${athletes[1]}` });
    await other.getByLabel("Peso (kg)").fill("43.5");
    await other.getByRole("button", { name: "Guardar peso" }).click();
    await expect(other).toBeHidden();

    await expect(page.getByText("2 de 2 con resultado")).toBeVisible();
    await page.getByRole("button", { name: /^Habilitados/ }).click();
    for (const name of athletes) {
      await expect(page.getByText(name)).toBeVisible();
    }
  });

  test("iniciar el torneo: la llave sale sorteada", async ({ page }) => {
    await page.goto(`/admin/torneos/${tournamentId}`);
    await page
      .getByRole("button", { name: "Cerrar el pesaje e iniciar torneo" })
      .click();
    await page.getByRole("button", { name: "Sí, cerrar e iniciar" }).click();
    await expect(
      page.getByRole("button", { name: "Finalizar torneo" }),
    ).toBeVisible();

    await page.goto(`/admin/categorias/${categoryId}`);
    await expect(page.getByRole("button", { name: /^Anotar: / })).toBeVisible();
  });

  test("áreas en curso: cambiar pide confirmación", async ({ page }) => {
    await page.goto(`/admin/torneos/${tournamentId}/areas`);
    const division = page.getByRole("combobox", {
      name: "Área de Cadete · Femenino",
      exact: true,
    });
    await expect(division.locator("option:checked")).toHaveText("Área 2");
    const confirm = page.getByRole("dialog", {
      name: "¿Pasar Cadete · Femenino a «Área 1»?",
    });

    await division.selectOption({ label: "Área 1" });
    await expect(confirm).toContainText("al final de la cola");
    await confirm.getByRole("button", { name: "Cancelar" }).click();
    await expect(division.locator("option:checked")).toHaveText("Área 2");

    await division.selectOption({ label: "Área 1" });
    await confirm.getByRole("button", { name: "Sí, pasar" }).click();
    await expect(division).toBeEnabled();
    await expect(division.locator("option:checked")).toHaveText("Área 1");
  });

  test("no se presenta y deshacer", async ({ page }) => {
    await page.goto(`/admin/categorias/${categoryId}`);
    await page.getByRole("button", { name: /^Anotar: / }).click();
    const score = page.getByRole("dialog", { name: /^Anotar / });
    const absent = score.getByRole("button", { name: / no se presenta$/ });
    await expect(absent).toHaveCount(2);
    await absent.first().click();
    await page
      .getByRole("dialog", { name: / no se presenta\?$/ })
      .getByRole("button", { name: "Sí, no se presenta" })
      .click();

    // The other one wins without fighting; the absent one keeps silver in the final.
    await expect(page.getByText("Campeón")).toBeVisible();
    await expect(page.getByText("AUSENTE")).toBeVisible();

    await page.getByRole("button", { name: /^Ver combate: / }).click();
    const detail = page.getByRole("dialog", { name: /Combate 1$/ });
    await expect(
      detail.getByText("No se presentó", { exact: true }),
    ).toBeVisible();
    await detail
      .getByRole("button", { name: "Deshacer «No se presenta»" })
      .click();
    await page
      .getByRole("dialog", { name: "¿Deshacer «No se presenta»?" })
      .getByRole("button", { name: "Sí, deshacer" })
      .click();

    // Pending again, ready to be scored.
    await expect(detail).toBeHidden();
    await expect(page.getByRole("button", { name: /^Anotar: / })).toBeVisible();
    await expect(page.getByText("AUSENTE")).toHaveCount(0);
  });

  test("anotar la final y verla en vivo en el sitio público", async ({
    page,
    context,
  }) => {
    const visitor = await context.newPage();
    await visitor.goto(`/categorias/${categoryId}`);
    await expect(visitor.getByText("Combate en curso")).toBeVisible();

    await page.goto(`/admin/categorias/${categoryId}`);
    for (const round of [1, 2]) {
      await page.getByRole("button", { name: /^Anotar: / }).click();
      const score = page.getByRole("dialog", { name: /^Anotar / });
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

    // Two rounds to the red side: the final is over and the podium shows its champion.
    await expect(page.getByText("Campeón")).toBeVisible();

    // The visitor's page refreshes itself (every 5 s) and the admin's save cleared the cache.
    await expect(visitor.getByText("Campeón")).toBeVisible({ timeout: 20_000 });
    await expect(visitor.getByText("Combate en curso")).toHaveCount(0);
  });

  test("imprimir el acta de la categoría terminada", async ({ page }) => {
    await page.goto(`/admin/categorias/${categoryId}`);
    await page.getByRole("link", { name: "Imprimir acta" }).click();
    await expect(page).toHaveURL(/\/acta$/);
    await expect(page.getByText("Acta de resultados")).toBeVisible();
    const sheet = page.getByRole("article");
    await expect(sheet).toContainText(`Copa E2E ${suffix}`);
    await expect(sheet).toContainText("9–4 · 9–4");
    await expect(sheet).toContainText(/Ganó .+, 2 rounds a 0/);
    await expect(sheet).toContainText("Oro");
    await expect(page.getByRole("button", { name: "Imprimir" })).toBeVisible();
  });

  test("el ranking usa los puntos del torneo", async ({ page }) => {
    await page.goto(`/torneos/${tournamentId}/ranking`);
    await expect(page.getByText(/^Puntos: Oro 10 · Plata 3/)).toBeVisible();
    // The champion's club got the 10 of a gold; the other one, the 3 of a silver.
    const clubs = page.getByRole("listitem").filter({ hasText: "puntos" });
    await expect(clubs).toHaveCount(2);
    await expect(clubs.first()).toContainText("10");
    await expect(clubs.last()).toContainText("3");
  });
});
