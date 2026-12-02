import { describe, expect, it } from "vitest";

import { tournamentStatusLabels } from "./labels";

describe("tournamentStatusLabels", () => {
  it("names each status for the admin", () => {
    expect(tournamentStatusLabels).toEqual({
      draft: "En preparación",
      registration_open: "Inscripciones abiertas",
      weigh_in: "Pesaje",
      in_progress: "En curso",
      finished: "Finalizado",
    });
  });
});
