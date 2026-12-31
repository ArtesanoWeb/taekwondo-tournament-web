import type {
  Discipline,
  Gender,
  Grade,
  MatchStatus,
  TournamentStatus,
  WeighInStatus,
} from "@/lib/api/types";

// Typed as Record<Enum, string> so a new enum value in the API fails the typecheck until translated.

export const tournamentStatusLabels: Record<TournamentStatus, string> = {
  draft: "En preparación",
  registration_open: "Inscripciones abiertas",
  weigh_in: "Pesaje",
  in_progress: "En curso",
  finished: "Finalizado",
};

export const matchStatusLabels: Record<MatchStatus, string> = {
  pending: "Pendiente",
  bye: "Pase directo",
  finished: "Finalizado",
  walkover: "Ganado sin pelear",
  no_contest: "Sin combate",
};

/** The weigh-in as the admin sees it (translations of `docs/API.md`). */
export const weighInStatusLabels: Record<WeighInStatus, string> = {
  pending: "Sin pesar",
  failed_first: "No entró en el primer pesaje",
  second_allowed: "Segundo pesaje habilitado",
  cleared: "Habilitado",
  disqualified: "Descalificado",
  no_show: "No se presentó",
  not_required: "No se pesa (Festival)",
};

export const genderLabels: Record<Gender, string> = {
  male: "Masculino",
  female: "Femenino",
};

/** In the API's order, from the lowest grade to the highest: forms list them like this. */
export const gradeLabels: Record<Grade, string> = {
  kup_10: "10.º Kup",
  kup_9: "9.º Kup",
  kup_8: "8.º Kup",
  kup_7: "7.º Kup",
  kup_6: "6.º Kup",
  kup_5: "5.º Kup",
  kup_4: "4.º Kup",
  kup_3: "3.er Kup",
  kup_2: "2.º Kup",
  kup_1: "1.er Kup",
  dan: "Dan",
};

export const disciplineLabels: Record<Discipline, string> = {
  sparring: "Combate",
  poomsae: "Poomsae",
};
