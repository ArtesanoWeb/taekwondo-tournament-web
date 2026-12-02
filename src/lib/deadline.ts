// The registration deadline: typed in Bolivian time (UTC-4 all year, no daylight saving) and sent
// to the API as ISO 8601 with that offset; the API answers in UTC.

const BOLIVIA_OFFSET = "-04:00";
const BOLIVIA_OFFSET_MS = -4 * 60 * 60 * 1000;

export type DeadlineInputs = { date: string; time: string };

/** `2027-02-28`, `23:59` → `2027-02-28T23:59:00-04:00`, or an error to show. */
export function parseDeadline(
  date: string,
  time: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const missing = [
    !date.trim() && "la fecha",
    !time.trim() && "la hora",
  ].filter(Boolean);
  if (missing.length > 0) {
    return { ok: false, error: `Falta ${missing.join(" y ")} límite.` };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return { ok: false, error: "La fecha o la hora límite no son válidas." };
  }
  return { ok: true, value: `${date}T${time}:00${BOLIVIA_OFFSET}` };
}

/** A deadline from the API (UTC) as the date and time to show in the inputs, in Bolivian time. */
export function deadlineInputs(isoDeadline: string): DeadlineInputs {
  const bolivian = new Date(
    new Date(isoDeadline).getTime() + BOLIVIA_OFFSET_MS,
  );
  const iso = bolivian.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/**
 * The last day the deadline can fall on: the eve of the tournament. The API counts the tournament's
 * day in UTC, so on that eve it has to be at 19:59 (Bolivian time) at the latest.
 */
export function lastDeadlineDay(tournamentDate: string): string {
  const day = new Date(`${tournamentDate.slice(0, 10)}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
