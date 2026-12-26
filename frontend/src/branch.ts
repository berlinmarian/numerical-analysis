import type { Calculation, Fields, Method } from "./model";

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
): Fields {
  const s = trace.steps[index];
  const seed = { ...fields, x0: String(s.x) };
  if ("a" in s) return { ...seed, a: String(s.a), b: String(s.b) };
  // Only offer a bracket if two recorded points have opposing signs or include a root.
  const neighbor = [trace.steps[index - 1], trace.steps[index + 1]].find(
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
  return trace.status === "Endpoint root" ? 0 : index + 1;
}
