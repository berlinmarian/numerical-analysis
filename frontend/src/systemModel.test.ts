import { expect, it } from "vitest";
import { stopsFor, variablesFor } from "./breakpoints";
import { systemFrames, numberField, type Trace } from "./systemModel";

const trace: Trace = {
  status: "Singular Jacobian",
  steps: [
    {
      x: 2,
      y: -1,
      f: 2,
      g: 1,
      residual: Math.sqrt(5),
      matrix: [4, 3, 1, -1],
      stepNorm: null,
    },
    {
      x: 1,
      y: 0,
      f: 3,
      g: 0,
      residual: 3,
      matrix: [3, 2, 6, 4],
      stepNorm: Math.sqrt(2),
    },
  ],
};
it("watches the current matrix and incoming displacement from step zero", () => {
  const frames = systemFrames(trace, 1e-8);
  expect(frames[0]).toMatchObject({
    step: 0,
    det: -7,
    norm: undefined,
    dx: undefined,
  });
  expect(frames[1]).toMatchObject({ dx: -1, dy: 1, det: 0, m21: 6 });
  for (const condition of [
    "det == 0",
    "residual > prev.residual",
    "abs(dy) == 1",
    "m21 > prev.m21",
    "step == 1",
  ])
    expect(stopsFor(condition, frames)).toEqual([1]);
  expect(variablesFor(frames[0])).not.toContain("fx");
});
it("keeps missing matrix values unavailable", () => {
  const [frame] = systemFrames(
    {
      status: "Undefined Jacobian",
      steps: [{ ...trace.steps[0], matrix: null }],
    },
    1e-6,
  );
  expect(frame.det).toBeUndefined();
  expect(stopsFor("det == 0", [frame])).toEqual([]);
});
it("preserves decimal commas and rejects blank branch coordinates", () => {
  expect(numberField("0,000001")).toBe(1e-6);
  expect(numberField(" ")).toBeNaN();
});
