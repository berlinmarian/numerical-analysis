import { expect, it } from "vitest";
import { seedBranch } from "./branch";
import { stopsFor, variables } from "./breakpoints";
import { diagnose } from "./diagnosis";
import { experimentInput, initial, iterations, measure } from "./model";

const trace = {
  status: "Iteration limit",
  steps: [
    { previousX: 1, previousFx: -1, x: 2, fx: 2, next: 4 / 3 },
    { previousX: 2, previousFx: 2, x: 4 / 3, fx: -2 / 9, next: null },
  ],
  evaluations: 3,
};

it("captures just the active secant parameters and counts updates independently of evaluations", () => {
  expect(
    experimentInput("secant", {
      ...initial,
      function: "x^2 - 2",
      x0: "1",
      x1: "2",
    }),
  ).toEqual({
    version: 1,
    method: "secant",
    parameters: {
      function: "x^2 - 2",
      x0: 1,
      x1: 2,
      tolerance: 1e-6,
      limit: 100,
    },
  });
  expect(iterations(trace)).toBe(1);
  expect(measure(trace.steps[1])).toBe(2 / 9);
});

it("distinguishes the previous point within a pair from the previous frame", () => {
  const frames = trace.steps.map((_, i) => variables(trace, i, 1e-6));
  expect(stopsFor("xprev == 1", frames)).toEqual([0]);
  expect(stopsFor("fprev == prev.fx", frames)).toEqual([1]);
  expect(stopsFor("abs(dx) < 1", frames)).toEqual([1]);
  expect(stopsFor("dfx != 0", frames)).toEqual([]);
  expect(stopsFor("next != 0", frames)).toEqual([0]);
});

it("restarts from the precise pair and reuses only sign-changing brackets", () => {
  expect(seedBranch(initial, trace, 1, "secant")).toMatchObject({
    x0: "2",
    x1: String(4 / 3),
  });
  expect(seedBranch(initial, trace, 1, "newton-raphson").x0).toBe(
    String(4 / 3),
  );
  expect(seedBranch(initial, trace, 1, "bisection")).toMatchObject({
    a: String(4 / 3),
    b: "2",
  });
  expect(diagnose(trace, { ...initial, limit: "1" })?.changes).toEqual({
    limit: "10",
  });
});

it("keeps the selected x as the current point for incoming branches", () => {
  const bracket = {
    steps: [{ a: 1, b: 2, fa: -1, fb: 2, x: 1.5, fx: 0.25, bound: 0.5 }],
    status: "Iteration limit",
  };
  expect(seedBranch(initial, bracket, 0, "secant")).toMatchObject({
    x0: "1",
    x1: "1.5",
  });
  const single = {
    steps: [{ x: 0, fx: 1, dfx: 0, next: null }],
    status: "Zero derivative",
  };
  expect(seedBranch(initial, single, 0, "secant")).toMatchObject({
    x0: "",
    x1: "0",
  });
});

it("identifies a repeated pair rather than a single repeated x", () => {
  const first = trace.steps[0],
    second = trace.steps[1];
  const cycle = {
    status: "Cycle detected",
    steps: [{ ...first, previousX: 0 }, first, second, first],
  };
  expect(diagnose(cycle, initial)?.cycleStart).toBe(1);
});
