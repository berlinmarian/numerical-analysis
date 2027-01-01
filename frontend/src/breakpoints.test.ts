import { describe, expect, it } from "vitest";
import {
  newtonWatched,
  parseCondition,
  stopsFor,
  variables,
} from "./breakpoints";
import type { Trace } from "./model";

const trace: Trace = {
  status: "Iteration limit",
  steps: [
    { a: 1, b: 2, fa: -2, fb: 1, x: 1.5, fx: -1.625, bound: 0.5 },
    { a: 1.5, b: 2, fa: -1.625, fb: 1, x: 1.75, fx: -0.640625, bound: 0.25 },
    {
      a: 1.75,
      b: 2,
      fa: -0.640625,
      fb: 1,
      x: 1.875,
      fx: 0.091796875,
      bound: 0.125,
    },
    {
      a: 1.75,
      b: 1.875,
      fa: -0.640625,
      fb: 0.091796875,
      x: 1.8125,
      fx: -0.295654296875,
      bound: 0.0625,
    },
  ],
};
const frames = trace.steps.map((_, i) => variables(trace, i, 0.0625));

describe("breakpoint comparisons", () => {
  it.each([
    ["step == 4", [3]],
    ["abs(fx) > abs(prev.fx)", [3]],
    ["abs(fx) < 1e-1", [2]],
    ["fx < 0", [0, 3]],
    ["bound <= tolerance", [3]],
    ["WIDTH>=.25", [0]],
    ["a != prev.a", [1]],
    ["prev.fb == fb", [1]],
    ["fx < -1.625", []],
  ] as const)("selects entries for %s", (condition, hits) => {
    expect(stopsFor(condition, frames)).toEqual(hits);
  });
  it.each([
    "",
    "fx",
    "fx = 1",
    "x < 1e999",
    "x < NaN",
    "prev.next > fx",
    "x + 1 > 0",
    "step == 1 || true",
    "x >= alert(1)",
    "constructor == 1",
    "abs(fx) < 1 < 2",
  ])("rejects %s", (condition) => {
    expect(parseCondition(condition)).toBeUndefined();
  });
  it("numbers an endpoint result as step zero", () => {
    expect(variables({ ...trace, status: "Endpoint root" }, 0, 1e-6).step).toBe(
      0,
    );
  });
});

it("matches Newton variables only when present and keeps missing values distinct from zero", () => {
  const calculation = {
    status: "Zero derivative",
    steps: [
      { x: 1, fx: 2, dfx: 2, next: 0 },
      { x: 0, fx: 1, dfx: 0, next: null },
    ],
  };
  const points = calculation.steps.map((_, i) =>
    variables(calculation, i, 1e-6),
  );
  expect(stopsFor("abs(dfx) < 0.0001", points)).toEqual([1]);
  expect(stopsFor("prev.next == x", points)).toEqual([1]);
  expect(stopsFor("next != 0", points)).toEqual([]);
  expect(stopsFor("abs(dx) > 0.5", points)).toEqual([1]);
  expect(parseCondition("width > 1", newtonWatched)).toBeUndefined();
});
