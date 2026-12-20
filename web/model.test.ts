import { test, expect } from "vitest";
import { sum, rate, audience, day } from "./model";
test("money and ratios", () => {
  expect(rate(2, 0)).toBe("0%");
  expect(
    sum(
      [{ name: "A", kind: "deals", data: { value: "125", probability: "20" } }],
      true,
    ),
  ).toBe(25);
});
test("date rollover", () => expect(day(1, "2024-02-28")).toBe("2024-02-29"));
test("audience requires opt-in and matching filters", () => {
  const people = ["Unknown", "Subscribed", "Unsubscribed"].map((consent) => ({
    kind: "leads",
    name: "A",
    score: 80,
    data: { consent, source: "Referral" },
  }));
  expect(
    audience(
      {
        kind: "campaigns",
        name: "Test",
        data: { source: "Referral", minimum: "70" },
      },
      people,
    ),
  ).toEqual([people[1]]);
});
