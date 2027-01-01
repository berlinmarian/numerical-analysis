import { type Calculation, type Fields } from "./model";

export type Diagnosis = {
  evidence: string;
  advice: string;
  changes: Partial<Omit<Fields, "function">>;
  cycleStart?: number;
};

// The solver owns the stop reason. A retry only proposes editable inputs.
// Never silently weaken tolerance or infer continuity from sampled values.
export function diagnose(
  trace: Calculation,
  fields: Fields,
): Diagnosis | undefined {
  const { steps, status } = trace;
  const last = steps[steps.length - 1];
  const { x, fx } = last;
  const tolerance = +fields.tolerance;
  const residual = Math.abs(fx);
  if ("a" in last) {
    const { a, b, bound } = last;
    if ("retained" in last && status === "Precision limit")
      return {
        evidence:
          "The secant intersection rounds to an existing endpoint. No smaller bracket was obtained.",
        advice: "Try a tighter sign-changing bracket or switch to Bisection.",
        changes: { a: "", b: "" },
      };
    if ("kind" in last && status === "Iteration limit") {
      const left = Math.sign(last.fa) === Math.sign(fx);
      return {
        evidence:
          "retained" in last
            ? `The same endpoint stayed fixed for ${last.retained} consecutive steps. |f(x)| = ${residual} and the remaining width is ${bound}.`
            : `The retained bracket width ${bound} exceeds ε = ${tolerance}.`,
        advice:
          "retained" in last
            ? "Try Bisection or Brent on the retained interval if one endpoint stays fixed."
            : "Restart from the retained bracket. Interpolation history starts fresh.",
        changes: {
          a: String(left ? x : a),
          b: String(left ? b : x),
          limit: String(Math.min(500, Math.max(+fields.limit * 2, 10))),
        },
      };
    }
    switch (status) {
      case "Check continuity":
        return {
          evidence: `The interval [${a}, ${b}] shrank to ${"kind" in last ? "width" : "radius"} ${bound}, yet |f(x)| = ${residual}. A sign change across a pole can mimic a root.`,
          advice:
            "Verify continuity first. Enter new bounds with opposite signs in a continuous region. There may be no root.",
          changes: { a: "", b: "" },
        };
      case "Precision limit":
        return {
          evidence: `The midpoint rounds to ${x === a ? "a" : "b"} at x = ${x}. The radius ${bound} still exceeds ε = ${tolerance}.`,
          advice: `More iterations cannot split these endpoints. If a bound of ${bound} is acceptable, enter it as the tolerance. Otherwise use higher precision.`,
          changes: { tolerance: "" },
        };
      case "Iteration limit": {
        // The first branch row repeats the current midpoint before any halvings.
        const halvings = Math.max(
          1,
          Math.ceil(Math.log2(bound) - Math.log2(tolerance)),
        );
        const limit = Math.min(500, Math.max(+fields.limit, halvings + 1));
        return {
          evidence: `The last error bound is ${bound}, above ε = ${tolerance}. In exact arithmetic, ${halvings} further ${halvings === 1 ? "halving would" : "halvings would"} meet the target.`,
          advice:
            `Restart from the last bracket with a limit of ${limit}. The first row repeats the current midpoint.` +
            (halvings >= 500
              ? " A single run is capped at 500 iterations."
              : ""),
          changes: { limit: String(limit) },
        };
      }
    }
    return;
  }
  if ("previousX" in last) {
    const { previousX, previousFx } = last;
    switch (status) {
      case "Zero denominator":
        return {
          evidence: `f(${previousX}) = f(${x}) = ${fx}. The secant is horizontal and the denominator is zero.`,
          advice:
            "Choose a second value with a different function value. Check that a real root exists.",
          changes: { x1: "" },
        };
      case "Cycle detected": {
        const cycleStart = steps.findIndex(
          (s) => "previousX" in s && s.previousX === previousX && s.x === x,
        );
        return {
          cycleStart,
          evidence: `The pair (${previousX}, ${x}) repeats step ${cycleStart + 1}.`,
          advice: "Change the second value to leave the repeating sequence.",
          changes: { x1: "" },
        };
      }
      case "Domain error":
      case "Range limit":
        return {
          evidence:
            status === "Domain error"
              ? "The secant reached a point where f(x) is undefined or overflows."
              : "The next estimate is non-finite or outside ±10¹².",
          advice:
            "Choose two new values near the root, within a continuous part of the domain.",
          changes: { x0: "", x1: "" },
        };
      case "Precision limit":
        return {
          evidence: `The intersection rounds to one of the two points. |f(x)| = ${residual} exceeds ε = ${tolerance}.`,
          advice:
            "Check the required accuracy before entering a new tolerance or choose another pair.",
          changes: { tolerance: "" },
        };
      case "Iteration limit": {
        const improving =
          previousFx !== null && residual < Math.abs(previousFx);
        const limit = Math.min(500, Math.max(10, +fields.limit * 2));
        return {
          evidence: `After ${steps.length - 1} accepted updates, |f(x)| = ${residual} still exceeds ε = ${tolerance}.`,
          advice: improving
            ? `The residual decreased. Continue from the last pair for up to ${limit} more updates.`
            : "The last update did not reduce the residual. Try another second value.",
          changes: improving ? { limit: String(limit) } : { x1: "" },
        };
      }
    }
    return;
  }
  const previous = steps[steps.length - 2];
  if ("alpha" in last && status === "Line search failed")
    return {
      evidence: `After ${last.backtracks} halvings, no valid trial reduced |f(x)| sufficiently.`,
      advice:
        "Choose another starting value near a root and check the domain and slope.",
      changes: { x0: "" },
    };
  if ("gx" in last) {
    if (status === "Cycle detected") {
      const cycleStart = steps.findIndex((s) => s.x === x);
      return {
        cycleStart,
        evidence: `x = ${x} repeats step ${cycleStart + 1}. The cycle has period ${steps.length - 1 - cycleStart}.`,
        advice:
          "Choose another start or solve g(x) − x = 0 with a different method.",
        changes: { x0: "" },
      };
    }
    if (status === "Domain error" || status === "Range limit")
      return {
        evidence: `The proposed x = ${last.gx} ${status === "Domain error" ? "is outside the finite domain of g." : "is outside ±10¹²."}`,
        advice: "Try a starting value whose iterates remain in the domain.",
        changes: { x0: "" },
      };
    if (status === "Iteration limit") {
      const improving = previous && residual < Math.abs(previous.fx);
      return {
        evidence: `|g(x) − x| = ${residual} exceeds ε = ${tolerance}.`,
        advice: improving
          ? "Continue from the last point and inspect the residual."
          : "Try another start or reformulate g(x).",
        changes: improving
          ? { limit: String(Math.min(500, Math.max(10, +fields.limit * 2))) }
          : { x0: "" },
      };
    }
    return;
  }
  const { dfx } = last;
  switch (status) {
    case "Cycle detected": {
      const cycleStart = steps.findIndex((s) => s.x === x);
      // Reflect the last jump away from the visited side of the cycle.
      const candidate = x + (x - previous.x);
      const usable =
        Math.abs(candidate) <= 1e12 && !steps.some((s) => s.x === candidate);
      return {
        evidence: `x = ${x} first appeared at step ${cycleStart + 1}. The same ${steps.length - 1 - cycleStart} updates would repeat.`,
        cycleStart,
        advice: usable
          ? `Try x₀ = ${candidate} by reflecting the previous point across the repeated x. This may lead to a different root or another cycle.`
          : "Choose a starting value outside the repeating sequence.",
        changes: { x0: usable ? String(candidate) : "" },
      };
    }
    case "Zero derivative":
      return {
        evidence: `At x = ${x}, f′(x) = 0 and f(x) = ${fx}. The horizontal tangent cannot cross the x-axis.`,
        advice:
          "Choose a different x₀ where the curve has a nonzero slope. Check that a real root exists first.",
        changes: { x0: "" },
      };
    case "Undefined slope":
      return {
        evidence: `f(${x}) = ${fx} is finite, but its derivative is undefined or non-finite. No tangent update is available.`,
        advice:
          "Enter an x₀ inside a smooth part of the domain, away from corners and boundaries.",
        changes: { x0: "" },
      };
    case "Domain error":
    case "Range limit": {
      const proposed = dfx ? x - fx / dfx : NaN;
      const target = Number.isFinite(proposed)
        ? `x = ${proposed}`
        : "a non-finite x";
      return {
        evidence:
          status === "Domain error"
            ? `The tangent from x = ${x} points to ${target}, where f(x) is undefined or overflows.`
            : `The tangent from x = ${x} points to ${target}, outside the supported range of ±10¹².`,
        advice:
          "Choose a new x₀ closer to the root, inside the domain and away from nearly horizontal tangents.",
        changes: { x0: "" },
      };
    }
    case "Precision limit":
      return {
        evidence: `The update rounds back to x = ${x}. The residual ${residual} exceeds ε = ${tolerance}.`,
        advice: `If |f(x)| = ${residual} is acceptable, enter that tolerance. More iterations from this x cannot improve the result at this precision.`,
        changes: { tolerance: "" },
      };
    case "Iteration limit": {
      const evidence = `After ${steps.length - 1} ${steps.length === 2 ? "update" : "updates"}, |f(x)| = ${residual} still exceeds ε = ${tolerance}.`;
      if (!dfx || !previous || residual >= Math.abs(previous.fx))
        return {
          evidence,
          advice: !dfx
            ? "The last slope is zero or unavailable. Enter another x₀ with a finite, nonzero slope."
            : "The last update did not reduce |f(x)|. Inspect convergence and try a different x₀ before raising the limit.",
          changes: { x0: "" },
        };
      const limit = Math.min(500, Math.max(10, +fields.limit * 2));
      return {
        evidence,
        advice: `The last update reduced |f(x)|. Continue from x₀ = ${x} with up to ${limit} more updates. Convergence is not guaranteed.`,
        changes: { limit: String(limit) },
      };
    }
  }
}
