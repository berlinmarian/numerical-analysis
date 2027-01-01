import type { Calculation } from "./model";

export type Breakpoint = { condition: string; enabled: boolean };

export function variables(
  trace: Calculation,
  index: number,
  tolerance: number,
) {
  const current = trace.steps[index];
  if ("previousX" in current) {
    const { x, fx, previousX, previousFx, next } = current;
    return {
      step: index + 1,
      x,
      fx,
      xprev: previousX ?? undefined,
      fprev: previousFx ?? undefined,
      next: next ?? undefined,
      dx: previousX === null ? undefined : x - previousX,
      tolerance,
    };
  }
  if ("dfx" in current) {
    const { x, fx, dfx, next } = current;
    return {
      step: index + 1,
      x,
      fx,
      dfx: dfx ?? undefined,
      next: next ?? undefined,
      dx: index ? x - trace.steps[index - 1].x : undefined,
      tolerance,
    };
  }
  const { a, b, x, fa, fb, fx, bound } = current;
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
export const newtonWatched = [
  "x",
  "fx",
  "dfx",
  "next",
  "dx",
  "tolerance",
] as const;
const secantWatched = [
  "xprev",
  "fprev",
  "x",
  "fx",
  "next",
  "dx",
  "tolerance",
] as const;
export function variablesFor(frame: Values) {
  return "xprev" in frame
    ? secantWatched
    : "dfx" in frame
      ? newtonWatched
      : watched;
}
type Name = keyof Values;

// A single comparison over recorded values. Never execute text as JavaScript.
function operand(
  source: string,
  allowNumber: boolean,
  allowed: readonly Name[],
): Read | undefined {
  if (allowNumber && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/.test(source)) {
    const n = Number(source);
    if (Number.isFinite(n)) return () => n;
  }
  const absolute = /^abs\((.+)\)$/.exec(source);
  const reference = absolute?.[1] ?? source;
  const prior = reference.startsWith("prev.");
  const key = prior ? reference.slice(5) : reference;
  const name = allowed.find((n) => n === key);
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

export function parseCondition(
  input: string,
  names: readonly Name[] = watched,
) {
  const match = /^([^=<>!]+)(==|!=|<=|>=|<|>)([^=<>!]+)$/.exec(
    input.trim().toLowerCase(),
  );
  if (!match) return;
  const [, lhs, op, rhs] = match;
  const allowed: Name[] = ["step", ...names];
  const left = operand(lhs.trim(), false, allowed);
  const right = operand(rhs.trim(), true, allowed);
  if (!left || !right) return;
  return (now: Values, previous?: Values) => {
    const a = left(now, previous),
      b = right(now, previous);
    return a !== undefined && b !== undefined && comparisons[op](a, b);
  };
}

// Stop on entry to a range, not on every subsequent step inside it.
export function stopsFor(condition: string, frames: Values[]) {
  const matches = parseCondition(
    condition,
    frames.length ? variablesFor(frames[0]) : watched,
  );
  const stops: number[] = [];
  let inside = false;
  frames.forEach((frame, i) => {
    const hit = matches?.(frame, frames[i - 1]) ?? false;
    if (hit && !inside) stops.push(i);
    inside = hit;
  });
  return stops;
}
