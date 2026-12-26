import type { Trace } from "./model";

export type Breakpoint = { condition: string; enabled: boolean };

export function variables(trace: Trace, index: number, tolerance: number) {
  const { a, b, x, fa, fb, fx, bound } = trace.steps[index];
  return {
    step: trace.status === "Endpoint root" ? 0 : index + 1,
    a,
    b,
    x,
    fa,
    fb,
    fx,
    width: b - a,
    bound,
    tolerance,
  };
}

type Values = ReturnType<typeof variables>;
type Read = (now: Values, previous?: Values) => number | undefined;
export const watched = [
  "a",
  "b",
  "x",
  "fa",
  "fb",
  "fx",
  "width",
  "bound",
  "tolerance",
] as const;
const names = ["step", ...watched] as const;

// A single comparison over recorded values. Never execute text as JavaScript.
function operand(source: string, allowNumber: boolean): Read | undefined {
  if (allowNumber && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/.test(source)) {
    const n = Number(source);
    if (Number.isFinite(n)) return () => n;
  }
  const absolute = /^abs\((.+)\)$/.exec(source);
  const reference = absolute?.[1] ?? source;
  const prior = reference.startsWith("prev.");
  const key = prior ? reference.slice(5) : reference;
  const name = names.find((n) => n === key);
  if (!name) return;
  return (now, previous) => {
    const value = (prior ? previous : now)?.[name];
    return absolute && value !== undefined ? Math.abs(value) : value;
  };
}

const comparisons: Record<string, (a: number, b: number) => boolean> = {
  "<": (a, b) => a < b,
  "<=": (a, b) => a <= b,
  ">": (a, b) => a > b,
  ">=": (a, b) => a >= b,
  "==": (a, b) => a === b,
  "!=": (a, b) => a !== b,
};

export function parseCondition(input: string) {
  const match = /^([^=<>!]+)(==|!=|<=|>=|<|>)([^=<>!]+)$/.exec(
    input.trim().toLowerCase(),
  );
  if (!match) return;
  const [, lhs, op, rhs] = match;
  const left = operand(lhs.trim(), false);
  const right = operand(rhs.trim(), true);
  if (!left || !right) return;
  return (now: Values, previous?: Values) => {
    const a = left(now, previous),
      b = right(now, previous);
    return a !== undefined && b !== undefined && comparisons[op](a, b);
  };
}

// Stop on entry to a range, not on every subsequent step inside it.
export function stopsFor(condition: string, frames: Values[]) {
  const matches = parseCondition(condition);
  const stops: number[] = [];
  let inside = false;
  frames.forEach((frame, i) => {
    const hit = matches?.(frame, frames[i - 1]) ?? false;
    if (hit && !inside) stops.push(i);
    inside = hit;
  });
  return stops;
}
