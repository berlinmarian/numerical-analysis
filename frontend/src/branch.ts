import {
  startsAtEndpoint,
  type Calculation,
  type Fields,
  type Method,
} from "./model";

export type Branch = {
  method: Method;
  fields: Fields;
  from: number;
  trace: Calculation;
};

// A fork uses the exact evaluated point or bracket, never a rounded table value.
export function seedBranch(
  fields: Fields,
  trace: Calculation,
  index: number,
  target?: Method,
): Fields {
  const s = trace.steps[index];
  const seed = { ...fields, x0: String(s.x) };
  const pair =
    "previousX" in s && s.previousX !== null && s.previousFx !== null
      ? { x: s.previousX, fx: s.previousFx }
      : undefined;
  const adjacent = [pair, trace.steps[index - 1], trace.steps[index + 1]];
  if (target === "secant") {
    // Keep the selected point as x₁ so the first branch residual aligns with it.
    const other =
      "a" in s
        ? Math.sign(s.fa) !== Math.sign(s.fx) && s.a !== s.x
          ? s.a
          : s.b !== s.x
            ? s.b
            : s.a
        : adjacent.find((p) => p && p.x !== s.x)?.x;
    return {
      ...fields,
      x0: other === undefined ? "" : String(other),
      x1: String(s.x),
    };
  }
  if ("a" in s) return { ...seed, a: String(s.a), b: String(s.b) };
  // Only offer a bracket if two recorded points have opposing signs or include a root.
  const neighbor = adjacent.find(
    (point) =>
      point && point.x !== s.x && Math.sign(point.fx) !== Math.sign(s.fx),
  );
  return {
    ...seed,
    a: neighbor ? String(Math.min(neighbor.x, s.x)) : "",
    b: neighbor ? String(Math.max(neighbor.x, s.x)) : "",
  };
}

export function stepNumber(trace: Calculation, index: number) {
  return startsAtEndpoint(trace) ? 0 : index + 1;
}

// Branch comparisons preserve the same zero equation, including the sign of its residual.
export function branchExpression(
  source: Method,
  target: Method,
  expression: string,
) {
  if (source === target) return expression;
  if (source === "fixed-point") return "(" + expression + ")-x";
  if (target === "fixed-point") return "x+(" + expression + ")";
  return expression;
}
