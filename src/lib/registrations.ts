import type { Athlete, Registration, TournamentStatus } from "@/lib/api/types";

/** Alphabetical by athlete name, Spanish rules (accents don't change the order: "Álvarez" ≈ "Alvarez"). */
export function sortByAthleteName(
  registrations: Registration[],
): Registration[] {
  return registrations.toSorted((a, b) =>
    a.athlete.name.localeCompare(b.athlete.name, "es", { sensitivity: "base" }),
  );
}

/** The API only lets registrations change while the registration is open (409 otherwise). */
export function canWithdraw(status: TournamentStatus): boolean {
  return status === "registration_open";
}

/** Registrations per tournament. The API allows an athlete only one category per tournament. */
export function countAthletesByTournament(
  registrations: Registration[],
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const { category } of registrations) {
    counts.set(
      category.tournament_id,
      (counts.get(category.tournament_id) ?? 0) + 1,
    );
  }
  return counts;
}

/** The only athlete data the "register" dialog needs in the browser. */
export type AthleteOption = {
  id: number;
  name: string;
  ci: string | null;
  club: string;
  weightKg: number;
  /**
   * The other category of this tournament the athlete is already in: the API allows one per
   * tournament, so they're shown but can't be registered here.
   */
  registeredIn: string | null;
};

/**
 * The athletes the API says fit the category (`eligible-athletes`: gender, weight, age and grade
 * group are its rules, not repeated here), minus those already in it. Those registered in another
 * category of the tournament go last, marked; the rest keep the API's order (by name).
 */
export function toAthleteOptions(
  eligible: Athlete[],
  tournamentRegistrations: Registration[],
  categoryId: number,
): AthleteOption[] {
  const registeredIn = new Map(
    tournamentRegistrations.map((registration) => [
      registration.athlete_id,
      registration.category_id === categoryId
        ? null
        : registration.category.name,
    ]),
  );
  const options = eligible
    .filter(
      (athlete) =>
        !registeredIn.has(athlete.id) || registeredIn.get(athlete.id) !== null,
    )
    .map((athlete) => ({
      id: athlete.id,
      name: athlete.name,
      ci: athlete.ci ?? null,
      club: athlete.club.name,
      weightKg: athlete.weight_kg,
      registeredIn: registeredIn.get(athlete.id) ?? null,
    }));
  return [
    ...options.filter((option) => option.registeredIn === null),
    ...options.filter((option) => option.registeredIn !== null),
  ];
}

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** Matches name or CI, ignoring accents and case, like the API's search. */
export function filterAthleteOptions(
  options: AthleteOption[],
  query: string,
): AthleteOption[] {
  const term = normalize(query);
  if (!term) return options;
  return options.filter(
    (option) =>
      normalize(option.name).includes(term) ||
      normalize(option.ci ?? "").includes(term),
  );
}
