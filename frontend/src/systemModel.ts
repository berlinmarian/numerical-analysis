import type { systemNames } from "./Navigation";
import type { Values } from "./breakpoints";
import { post } from "./model";
export type Point = {
  x: number;
  y: number;
  f: number;
  g: number;
  residual: number;
  stepNorm: number | null;
  matrix: number[] | null;
};
export type Trace = {
  status: string;
  steps: Point[];
  failure?: { cause: string; consistent: boolean } | null;
};
export type Result = {
  newton: Trace;
  broyden: Trace;
  left: number;
  bottom: number;
  size: number;
  first: number[][];
  second: number[][];
};
export type Method = keyof typeof systemNames;
export const defaults = {
  f: "x^2 + y^2 - 5",
  g: "exp(x) + y - 1",
  x0: "1",
  y0: "-1",
  tolerance: "1e-8",
  limit: "100",
  identity: false,
};

export type SystemFields = typeof defaults;
export type SystemRun = { fields: SystemFields; data: Result };
export type BranchSource = { run: number; method: Method; step: number };
export type SystemBranch = SystemRun & { source: BranchSource; method: Method };

export function numberField(value: string) {
  return value.trim() ? Number(value.trim().replace(",", ".")) : NaN;
}
export async function solveSystem(input: SystemFields, signal: AbortSignal) {
  const numbers = Object.fromEntries(
    (["x0", "y0", "limit", "tolerance"] as const).map((k) => [
      k,
      numberField(input[k]),
    ]),
  );
  if (
    Object.values(numbers).some((n) => !Number.isFinite(n)) ||
    !Number.isInteger(numbers.limit)
  )
    throw new Error("Use finite numbers and an integer iteration limit.");
  return post<Result>("systems", { ...input, ...numbers }, signal);
}

export function systemFrames(trace: Trace, tolerance: number): Values[] {
  return trace.steps.map(({ x, y, f, g, residual, stepNorm, matrix }, step) => {
    const prev = trace.steps[step - 1];
    const [m11, m12, m21, m22] = matrix ?? [];
    const det = m11 * m22 - m12 * m21;
    return {
      step,
      x,
      y,
      f,
      g,
      residual,
      tolerance,
      dx: prev ? x - prev.x : undefined,
      dy: prev ? y - prev.y : undefined,
      norm: stepNorm ?? undefined,
      m11,
      m12,
      m21,
      m22,
      det: Number.isFinite(det) ? det : undefined,
    };
  });
}
