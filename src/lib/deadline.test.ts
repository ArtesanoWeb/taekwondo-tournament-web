import { describe, expect, it } from "vitest";

import { deadlineInputs, lastDeadlineDay, parseDeadline } from "./deadline";

describe("parseDeadline", () => {
  it("sends the Bolivian date and time with their offset", () => {
    expect(parseDeadline("2027-02-28", "23:59")).toEqual({
      ok: true,
      value: "2027-02-28T23:59:00-04:00",
    });
  });

  it("names what's missing", () => {
    expect(parseDeadline("", "")).toEqual({
      ok: false,
      error: "Falta la fecha y la hora límite.",
    });
    expect(parseDeadline("2027-02-28", " ")).toEqual({
      ok: false,
      error: "Falta la hora límite.",
    });
  });

  it("rejects malformed values", () => {
    expect(parseDeadline("28/02/2027", "23:59")).toMatchObject({ ok: false });
    expect(parseDeadline("2027-02-28", "11 p. m.")).toMatchObject({
      ok: false,
    });
  });
});

describe("deadlineInputs", () => {
  it("shows a UTC deadline in Bolivian time, even across midnight", () => {
    expect(deadlineInputs("2027-03-01T03:59:00Z")).toEqual({
      date: "2027-02-28",
      time: "23:59",
    });
    expect(deadlineInputs("2027-11-29T15:23:15.574847Z")).toEqual({
      date: "2027-11-29",
      time: "11:23",
    });
  });
});

describe("lastDeadlineDay", () => {
  it("is the eve of the tournament, across months", () => {
    expect(lastDeadlineDay("2027-03-01")).toBe("2027-02-28");
    expect(lastDeadlineDay("2026-12-13")).toBe("2026-12-12");
  });
});
