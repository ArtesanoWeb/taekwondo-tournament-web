// Loads demo data into a LOCAL backend so every state can be seen in the frontend: a tournament
// in each status of the lifecycle and, in the one being played, finished, in progress and pending
// matches, byes, a walkover, a two-athlete final, a champion without a fight and a Festival list.
// Usage: `npm run seed` (backend running with `docker compose up` in ../Backend). Follows the
// lifecycle of API 0.9.0+ (see `main`).

const API_URL = process.env.SEED_API_URL ?? "http://localhost:8000";
const USERNAME = process.env.SEED_USERNAME ?? "admin";
const PASSWORD = process.env.SEED_PASSWORD ?? "admin";
const MARKER = "Copa de Prueba 2026";

// The API can't delete tournaments, clubs or athletes, so seeding a shared server can't be undone.
const host = new URL(API_URL).hostname;
if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
  console.error(
    `Solo se cargan datos de prueba en un backend local (recibido: ${API_URL}).`,
  );
  process.exit(1);
}

let token;

async function request(method, path, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      `${method} ${path} → ${response.status}: ${JSON.stringify(data.detail)}`,
    );
  }
  return data;
}

const post = (path, body) => request("POST", path, body);
const get = (path) => request("GET", path);

// Right after `docker compose up` the container is running but the API is still applying
// migrations, so wait for /health instead of failing with "fetch failed".
async function waitForBackend(seconds = 60) {
  for (let i = 0; i < seconds; i++) {
    try {
      if ((await fetch(`${API_URL}/health`)).ok) return;
    } catch {
      // Not accepting connections yet.
    }
    if (i === 0) console.log(`Esperando al backend en ${API_URL}…`);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(
    `No hay backend en ${API_URL}. Levantarlo con: cd ../Backend && docker compose up -d`,
  );
}

async function login() {
  const response = await fetch(`${API_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ username: USERNAME, password: PASSWORD }),
  });
  if (!response.ok)
    throw new Error(`No se pudo iniciar sesión (${response.status}).`);
  token = (await response.json()).access_token;
}

const FIRST_NAMES = {
  male: [
    "Mateo",
    "Santiago",
    "Diego",
    "Joaquín",
    "Thiago",
    "Gabriel",
    "Lucas",
    "Bruno",
    "Adrián",
    "Iker",
  ],
  female: [
    "Valentina",
    "Camila",
    "Sofía",
    "Isabella",
    "Luciana",
    "Mariana",
    "Antonella",
    "Renata",
    "Daniela",
    "Ximena",
  ],
};
const LAST_NAMES = [
  "Quispe",
  "Mamani",
  "Rojas",
  "Vargas",
  "Choque",
  "Flores",
  "Gutiérrez",
  "Torrez",
  "Mendoza",
  "Céspedes",
  "Arce",
  "Villca",
];
let nameIndex = 0;

function nextName(gender) {
  const first = FIRST_NAMES[gender][nameIndex % FIRST_NAMES[gender].length];
  const last = LAST_NAMES[(nameIndex * 7) % LAST_NAMES.length];
  const second = LAST_NAMES[(nameIndex * 5 + 3) % LAST_NAMES.length];
  nameIndex += 1;
  return `${first} ${last} ${second}`;
}

/** `date` minus `days`, as a date (YYYY-MM-DD). */
function daysBefore(date, days) {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 10);
}

/** Today plus `days`, as a date. Every tournament is in the future: its deadline has to be. */
function daysFromToday(days) {
  const day = new Date();
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/**
 * Creates the athletes of a group and registers each one in the category of the tournament it
 * fits (since API 0.8.0 the categories come from the tournament's structure). Returns the
 * category and the registrations, to weigh them in later.
 */
async function registerGroup(tournament, clubs, group) {
  const year = Number(tournament.date.slice(0, 4));
  const registrations = [];
  let categoryId;
  for (let i = 0; i < group.athletes; i++) {
    const athlete = await post("/api/v1/athletes", {
      name: nextName(group.gender),
      birth_date: `${year - group.age}-0${(i % 9) + 1}-15`,
      gender: group.gender,
      grade: group.grade,
      // One decimal at most (API 0.8.0), and inside the same weight division.
      weight_kg: group.weight - (i % 4) * 0.5,
      club_id: clubs[i % clubs.length].id,
    });
    // One per discipline: the matches are what the site shows.
    const eligible = await get(
      `/api/v1/athletes/${athlete.id}/eligible-categories?tournament_id=${tournament.id}`,
    );
    const category = eligible.find(
      (candidate) => candidate.discipline !== "poomsae",
    );
    if (category === undefined) {
      throw new Error(`${athlete.name} no encaja en ninguna categoría.`);
    }
    categoryId = category.id;
    const registration = await post("/api/v1/registrations", {
      athlete_id: athlete.id,
      category_id: category.id,
    });
    registrations.push({ ...registration, weight: athlete.weight_kg });
  }
  return { categoryId, registrations };
}

/**
 * The weigh-in (API 0.9.0): everyone at their declared weight, except `noShow` athletes of the
 * group, who aren't weighed and so lose without fighting once the tournament starts. Festival
 * isn't weighed.
 */
async function weighGroup(group, registrations) {
  if (group.festival) return;
  for (const [index, registration] of registrations.entries()) {
    if (index < (group.noShow ?? 0)) continue;
    const overweight = index < (group.noShow ?? 0) + (group.failedFirst ?? 0);
    await post(`/api/v1/registrations/${registration.id}/weigh-in`, {
      weight_kg: overweight ? registration.weight + 5 : registration.weight,
    });
  }
}

// Score patterns per round so results look varied: [red, blue] points.
const SCORE_PATTERNS = [
  [
    [12, 5],
    [9, 7],
  ],
  [
    [4, 10],
    [11, 6],
    [8, 3],
  ],
  [
    [6, 9],
    [3, 7],
  ],
  [
    [10, 8],
    [5, 12],
    [14, 9],
  ],
];

/** Plays `count` matches in bracket order (round by round), or all of them with `Infinity`. */
async function playMatches(categoryId, count) {
  let played = 0;
  while (played < count) {
    const bracket = await get(`/api/v1/categories/${categoryId}/bracket`);
    const next = bracket.matches
      .filter(
        (m) => m.status === "pending" && m.athlete_red_id && m.athlete_blue_id,
      )
      .sort((a, b) => a.round_number - b.round_number || a.slot - b.slot)[0];
    if (!next) return;
    const pattern = SCORE_PATTERNS[next.id % SCORE_PATTERNS.length];
    // Since API 0.6.0 each round says its number: the next one after the last saved.
    for (const [index, [red_points, blue_points]] of pattern.entries()) {
      await post(`/api/v1/matches/${next.id}/rounds`, {
        round_number: index + 1,
        red_points,
        blue_points,
      });
    }
    played += 1;
  }
}

// Each group is a set of athletes alike enough to land in the same category: gender, age at the
// tournament, grade and weight. `matchesToPlay` only once the tournament is in progress.
const cadeteBoys = { gender: "male", age: 13, grade: "kup_6" };
const juniorGirls = { gender: "female", age: 16, grade: "kup_3" };

const TOURNAMENTS = [
  {
    tournament: {
      name: MARKER,
      date: daysFromToday(10),
      location: "Coliseo Cerrado, Cochabamba",
    },
    status: "in_progress",
    groups: [
      // 8 athletes, one who didn't show up at the weigh-in: their first match is a walkover.
      { ...cadeteBoys, weight: 44, athletes: 8, noShow: 1, matchesToPlay: 4 },
      { ...juniorGirls, weight: 54, athletes: 5, matchesToPlay: 1 },
      {
        gender: "male",
        age: 25,
        grade: "dan",
        weight: 70,
        athletes: 2,
        matchesToPlay: Infinity,
      },
      {
        gender: "female",
        age: 10,
        grade: "kup_8",
        weight: 31,
        athletes: 3,
        matchesToPlay: 0,
      },
      { ...cadeteBoys, weight: 60, athletes: 16, matchesToPlay: 10 },
      // Alone in their categories: champions without a fight, the candidates for an exhibition.
      { ...juniorGirls, weight: 70, athletes: 1 },
      { ...cadeteBoys, weight: 70, athletes: 1 },
      // Festival (up to 9 years): no weigh-in and no bracket, just the list.
      {
        gender: "female",
        age: 7,
        grade: "kup_10",
        weight: 25,
        athletes: 3,
        festival: true,
      },
    ],
  },
  {
    tournament: {
      name: "Copa Invierno 2026",
      date: daysFromToday(12),
      location: "Polideportivo, Quillacollo",
    },
    status: "finished",
    groups: [
      { ...cadeteBoys, weight: 44, athletes: 4, matchesToPlay: Infinity },
    ],
  },
  {
    tournament: {
      name: "Copa en Pesaje 2026",
      date: daysFromToday(14),
      location: "Coliseo de Sacaba",
    },
    status: "weigh_in",
    groups: [
      // One not weighed yet and one over the limit at the first weigh-in; the rest cleared.
      { ...cadeteBoys, weight: 44, athletes: 4, noShow: 1, failedFirst: 1 },
    ],
  },
  {
    tournament: {
      name: "Torneo de Primavera 2027",
      date: "2027-03-20",
      location: "Sacaba, Cochabamba",
    },
    status: "registration_open",
    groups: [{ ...cadeteBoys, weight: 44, athletes: 3 }],
  },
  {
    // Only with a session: the public never sees a tournament in preparation.
    tournament: {
      name: "Torneo en Preparación 2027",
      date: "2027-05-15",
      location: "Tiquipaya, Cochabamba",
    },
    status: "draft",
    groups: [],
  },
];

async function main() {
  await waitForBackend();
  await login();
  const existing = await get("/api/v1/tournaments");
  if (existing.some((t) => t.name === MARKER)) {
    console.log(`Los datos de prueba ya están cargados ("${MARKER}").`);
    console.log(
      "Para empezar de cero: cd ../Backend && docker compose down -v && docker compose up",
    );
    return;
  }

  const clubs = [];
  for (const name of [
    "Dojang Central",
    "Club Halcones",
    "Escuela Hwarang",
    "Tigres del Valle",
  ]) {
    clubs.push(await post("/api/v1/clubs", { name }));
  }

  for (const spec of TOURNAMENTS) {
    // The lifecycle of API 0.9.0: draft → registration_open → weigh_in → in_progress → finished.
    const tournament = await post("/api/v1/tournaments", spec.tournament);
    const id = tournament.id;
    if (spec.status !== "draft") {
      // The deadline has a time zone and falls before the tournament's day.
      await request("PATCH", `/api/v1/tournaments/${id}`, {
        registration_deadline: `${daysBefore(tournament.date, 2)}T23:59:00-04:00`,
      });
      await post(`/api/v1/tournaments/${id}/open-registration`);
    }
    const registered = [];
    for (const group of spec.groups) {
      registered.push(await registerGroup(tournament, clubs, group));
    }
    if (spec.status === "registration_open" || spec.status === "draft") {
      console.log(`✓ ${tournament.name} → /torneos/${id}`);
      continue;
    }

    await post(`/api/v1/tournaments/${id}/close-registration`);
    for (const [index, group] of spec.groups.entries()) {
      await weighGroup(group, registered[index].registrations);
    }
    if (spec.status === "weigh_in") {
      console.log(`✓ ${tournament.name} → /torneos/${id}`);
      continue;
    }

    // `start` draws every bracket (API 0.9.0); then some of their matches are played.
    await post(`/api/v1/tournaments/${id}/start`);
    for (const [index, group] of spec.groups.entries()) {
      if (group.matchesToPlay !== undefined) {
        await playMatches(registered[index].categoryId, group.matchesToPlay);
      }
    }
    if (spec.status === "finished") {
      await post(`/api/v1/tournaments/${id}/finish`);
    }
    console.log(
      `✓ ${tournament.name} (${spec.groups.length} categorías con inscritos) → /torneos/${id}`,
    );
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
