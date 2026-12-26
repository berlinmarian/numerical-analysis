import { expect, it } from "vitest";
import { initial, iterations, type Calculation } from "./model";
import { seedBranch, stepNumber } from "./branch";
import { logScale } from "./LogGrid";

it("seeds either solver with unrounded bracket values", () => {
  const a = 1.123456789123456,
    b = 1.123456789123458;
  const point = { a, b, x: (a + b) / 2, fa: -1, fb: 1, fx: 0, bound: 0 };
  const trace = { status: "Exact root", steps: [point] };
  expect(seedBranch(initial, trace, 0)).toEqual({
    ...initial,
    a: String(a),
    b: String(b),
    x0: String(point.x),
  });
});

it("offers only adjacent sign-changing Newton brackets", () => {
  const trace = {
    status: "Iteration limit",
    steps: [-3, -2, 1].map((fx, x) => ({ x, fx, dfx: 1, next: null })),
  };
  expect(seedBranch(initial, trace, 0)).toMatchObject({ a: "", b: "" });
  expect(seedBranch(initial, trace, 1)).toMatchObject({
    a: "1",
    b: "2",
    x0: "1",
  });
  expect(seedBranch(initial, trace, 2)).toMatchObject({
    a: "1",
    b: "2",
    x0: "2",
  });
  expect(iterations(trace)).toBe(2);
});

it("keeps zero residuals and endpoint-only comparisons finite", () => {
  const endpoint: Calculation = {
    status: "Endpoint root",
    steps: [{ a: 0, b: 2, x: 0, fx: 0, fa: 0, fb: 2, bound: 0 }],
  };
  expect(iterations(endpoint)).toBe(0);
  expect(stepNumber(endpoint, 0)).toBe(0);
  const scale = logScale(500, 260, 1, [0, 0]);
  expect(scale.x(0)).toBeGreaterThan(0);
  expect(scale.y(0)).toBe(scale.bottom);
  expect(scale.ticks).toEqual([0]);
  expect(scale.levels.every(Number.isFinite)).toBe(true);
});
