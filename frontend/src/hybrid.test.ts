import { it, expect } from "vitest";
import { stopsFor, variables } from "./breakpoints";
import { diagnose } from "./diagnosis";
import { historyData } from "./history";
import {
  iterations,
  experimentInput,
  initial,
  type BrentStep,
  type DampedStep,
} from "./model";
import { seedBranch } from "./branch";

const brent: BrentStep = {
  a: 1,
  b: 2,
  fa: -2,
  fb: 4,
  x: 4 / 3,
  fx: -26 / 27,
  bound: 2 / 3,
  kind: "Secant",
  reason: "Two values",
};
const damped: DampedStep = {
  x: 10,
  fx: Math.log(10),
  dfx: 0.1,
  full: 10 - Math.log(10) * 10,
  alpha: 0.25,
  next: 10 - Math.log(10) * 2.5,
};

it("keeps bracket and damping inputs separate", () => {
  const fields = { ...initial, damping: "0.5", x0: "10" };
  expect(experimentInput("brent", fields).parameters).toEqual({
    function: initial.function,
    a: 1,
    b: 2,
    limit: 100,
    tolerance: 1e-6,
  });
  expect(experimentInput("damped-newton", fields).parameters).toEqual({
    function: initial.function,
    x0: 10,
    damping: 0.5,
    limit: 100,
    tolerance: 1e-6,
  });
  expect(
    experimentInput("newton-raphson", fields).parameters,
  ).not.toHaveProperty("damping");
});

it("uses the retained interval for a Brent retry and the recorded one for a normal branch", () => {
  const trace = { status: "Iteration limit", steps: [brent] };
  expect(diagnose(trace, initial)?.changes).toMatchObject({
    a: String(4 / 3),
    b: "2",
  });
  expect(seedBranch(initial, trace, 0, "bisection")).toMatchObject({
    a: "1",
    b: "2",
  });
  const frame = variables(trace, 0, 1e-6);
  expect(frame.width).toBe(1);
  expect(frame.bound).toBe(2 / 3);
  expect(historyData(trace, "Error bound").csv).toContain(
    "1,Secant,1,2," + String(4 / 3),
  );
});

it("records fixed damping separately from the full Newton step", () => {
  const trace = {
    status: "Iteration limit",
    steps: [damped, { ...damped, alpha: null, next: null }],
  };
  const frames = trace.steps.map((_, i) => variables(trace, i, 1e-6));
  expect(stopsFor("alpha < 1", frames)).toEqual([0]);
  expect(stopsFor("alpha == 0", frames)).toEqual([]);

  expect(historyData(trace, "|f(x)|").csv).toContain(",0.25,");
});

it("does not count a reused Brent endpoint as an update", () => {
  const endpoint: BrentStep = { ...brent, kind: "Endpoint", x: 1, fx: -2 };
  expect(iterations({ status: "Converged", steps: [brent, endpoint] })).toBe(1);
});
