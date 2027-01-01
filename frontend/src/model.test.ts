import { expect, it } from "vitest";
import { experimentInput, initial } from "./model";

it("captures a Bisection experiment without hidden Newton settings", () => {
  const fields = { ...initial, a: "1.0000000000000002", x0: "" };
  const input = experimentInput("bisection", fields);
  fields.a = "0";
  expect(JSON.parse(JSON.stringify(input))).toEqual({
    version: 1,
    method: "bisection",
    parameters: {
      function: initial.function,
      a: 1.0000000000000002,
      b: 2,
      tolerance: 1e-6,
      limit: 100,
    },
  });
});

it("keeps a zero starting value and omits the previous bracket", () => {
  expect(experimentInput("newton-raphson", { ...initial, x0: "0" })).toEqual({
    version: 1,
    method: "newton-raphson",
    parameters: {
      function: initial.function,
      x0: 0,
      tolerance: 1e-6,
      limit: 100,
    },
  });
});
