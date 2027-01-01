import { it, expect } from "vitest";
import { branchExpression } from "./branch";
import { variables, stopsFor } from "./breakpoints";
import { historyData } from "./history";
import { experimentInput, initial, measure, type Calculation } from "./model";

it("uses a starting point for g and a bracket for Regula Falsi", () => {
  expect(experimentInput("fixed-point", initial).parameters).toMatchObject({
    x0: 2,
  });
  expect(experimentInput("regula-falsi", initial).parameters).toMatchObject({
    a: 1,
    b: 2,
  });
});
it("branches using the same signed residual", () => {
  expect(branchExpression("fixed-point", "regula-falsi", "cos(x)")).toBe(
    "(cos(x))-x",
  );
  expect(branchExpression("brent", "fixed-point", "x^2-2")).toBe("x+(x^2-2)");
  expect(branchExpression("fixed-point", "fixed-point", "cos(x)")).toBe(
    "cos(x)",
  );
});
it("records both the map and the difference used by the debugger", () => {
  const trace: Calculation = {
    status: "Iteration limit",
    steps: [
      { x: 2, gx: 1, dgx: -0.5, fx: -1, next: 1 },
      { x: 1, gx: 2, dgx: -2, fx: 1, next: null },
    ],
  };
  const frames = trace.steps.map((_, i) => variables(trace, i, 1e-6));
  expect(stopsFor("abs(dgx) >= 1", frames)).toEqual([1]);
  expect(historyData(trace, "residual").csv).toContain("1,2,1,-0.5,-1,1");
});
it("tracks endpoint retention separately from residual", () => {
  const trace: Calculation = {
    status: "Iteration limit",
    steps: [
      {
        kind: "Regula Falsi",
        reason: "",
        a: 0,
        b: 2,
        fa: -1,
        fb: 3,
        x: 0.5,
        fx: -0.75,
        bound: 1.5,
        retained: 1,
      },
    ],
  };
  expect(variables(trace, 0, 1e-6).held).toBe(1);
  expect(measure(trace.steps[0])).toBe(0.75);
  expect(historyData(trace, "residual").csv).toContain("1,0,2,0.5,-0.75,1.5,1");
});
