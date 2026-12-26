import { expect, it } from "vitest";
import { diagnose } from "./diagnosis";
import { initial, type NewtonStep } from "./model";

const bracket = { a: 1, b: 2, x: 1.5, fx: -1.625, fa: -2, fb: 1, bound: 0.5 };
const point = { x: 0, fx: 2, dfx: -2, next: 1 };

it("counts the repeated midpoint and caps a Bisection retry at 500 rows", () => {
  const trace = { status: "Iteration limit", steps: [bracket] };
  const fields = { ...initial, limit: "1" };
  expect(diagnose(trace, fields)?.changes).toEqual({ limit: "20" });
  expect(diagnose(trace, { ...fields, tolerance: "1e-300" })?.changes).toEqual({
    limit: "500",
  });
});

it("does not infer a safe interval from a continuity warning", () => {
  expect(
    diagnose({ status: "Check continuity", steps: [bracket] }, initial)
      ?.changes,
  ).toEqual({ a: "", b: "" });
});

it("requires a conscious change of tolerance at either precision limit", () => {
  for (const trace of [{ steps: [{ ...bracket, x: 1 }] }, { steps: [point] }]) {
    expect(
      diagnose({ status: "Precision limit", ...trace }, initial)?.changes,
    ).toEqual({ tolerance: "" });
  }
});

it("finds a cycle after a prefix and avoids recycling a visited x", () => {
  const steps = [
    { ...point, x: -1 },
    point,
    { ...point, x: 1 },
    { ...point, next: null },
  ];
  const issue = diagnose({ status: "Cycle detected", steps }, initial);
  expect(issue?.cycleStart).toBe(1);
  expect(issue?.changes).toEqual({ x0: "" });
});

it.each(["Zero derivative", "Undefined slope", "Range limit", "Domain error"])(
  "leaves the start open on %s",
  (status) => {
    const last: NewtonStep = {
      ...point,
      dfx:
        status === "Zero derivative"
          ? 0
          : status === "Undefined slope"
            ? null
            : 1,
      next: null,
    };
    const issue = diagnose({ status, steps: [last] }, initial);
    expect(issue?.changes).toEqual({ x0: "" });
    expect(issue?.evidence).not.toMatch(/NaN|Infinity/);
  },
);

it("suggests continuing Newton only after improvement with a usable slope", () => {
  const retry = (fx: number, dfx: number | null) =>
    diagnose(
      {
        status: "Iteration limit",
        steps: [point, { x: 1, fx, dfx, next: null }],
      },
      { ...initial, limit: "1" },
    )?.changes;
  expect(retry(1, 2)).toEqual({ limit: "10" });
  expect(retry(3, 2)).toEqual({ x0: "" });
  expect(retry(1, 0)).toEqual({ x0: "" });
  expect(retry(1, null)).toEqual({ x0: "" });
});

it("leaves successful calculations alone", () => {
  for (const status of ["Exact root", "Endpoint root", "Converged"])
    expect(diagnose({ status, steps: [bracket] }, initial)).toBeUndefined();
});
