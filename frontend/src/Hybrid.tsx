import { Formula } from "./Formula";
import { format, type BrentStep, type DampedStep } from "./model";

type Props<T> = { step: T; index: number; status: string; tolerance: number };

export function BrentExplanation({ step, index, tolerance }: Props<BrentStep>) {
  const { kind, reason, x, fx, bound, a, b, fa } = step;
  const retained =
    fx === 0 ? [x, x] : Math.sign(fa) === Math.sign(fx) ? [x, b] : [a, x];
  return (
    <section className="panel explanation" aria-label="Step explanation">
      <div>
        <h3>
          Step {kind === "Endpoint" && index === 0 ? 0 : index + 1} · {kind}
        </h3>
        <p>
          {reason}{" "}
          {kind === "Bisection" && "Use the midpoint to halve the bracket."}
        </p>
      </div>
      <div>
        <h3>Selected point</h3>
        <div className="values">
          <span>x = {x}</span>
          <strong>f(x) = {fx}</strong>
        </div>
      </div>
      <div>
        <h3>{fx === 0 ? "Root found" : "Retained bracket"}</h3>
        <code>{fx === 0 ? "x = " + x : "[" + retained.join(", ") + "]"}</code>
        <p>
          Width {format(bound)} {bound <= tolerance ? "≤" : ">"} ε = {tolerance}
        </p>
      </div>
    </section>
  );
}

export function DampedExplanation({
  step,
  index,
  status,
  tolerance,
}: Props<DampedStep>) {
  const { full, alpha, next, fx } = step;
  return (
    <section className="panel explanation" aria-label="Step explanation">
      <div>
        <h3>Step {index + 1} · Damped Newton</h3>
        <div className="equation">
          <Formula latex="x_{n+1}=x_n-\alpha\dfrac{f(x_n)}{f'(x_n)}" />
        </div>
      </div>
      <div>
        <h3>Fixed damping</h3>
        <div className="values">
          <span>Full step x = {full ?? "—"}</span>
          <strong>Fixed α = {alpha ?? "—"}</strong>
        </div>
      </div>
      <div>
        <h3>{next === null ? "Stop · " + status : "Accepted estimate"}</h3>
        {next === null ? (
          <code>
            |f(x)| = {Math.abs(fx)} {Math.abs(fx) <= tolerance ? "≤" : ">"} ε ={" "}
            {tolerance}
          </code>
        ) : (
          <>
            <code>x = {next}</code>
            <p>The same α applies at every update.</p>
          </>
        )}
      </div>
    </section>
  );
}

export function BrentGuide() {
  return (
    <>
      <h3>Choosing the next point</h3>
      <p>
        Start with a continuous function and opposite signs at the endpoints.
        Brent’s Method uses a secant or inverse quadratic interpolation (IQI) to
        estimate the root. If the estimate falls outside the safe part of the
        bracket or progress is too slow, it bisects the interval.
      </p>
      <p>
        Try x^3 - x - 2 on [1, 2] for interpolation or x^10 - 1 on [0, 2] for a
        fallback. The shaded interval shows the bracket before each step. The
        explanation shows the retained bracket.
      </p>
      <h3>Reading the results</h3>
      <p>
        The remaining bracket width bounds the distance from the selected point
        to a root, assuming continuity. Stop at an exact zero or when the width
        is within ε plus a floating-point allowance of four machine epsilons
        times |x|. The final endpoint selection reuses a known value. A sign
        change across a pole may give a misleading result.
      </p>
    </>
  );
}

export function DampedGuide() {
  return (
    <>
      <h3>Shortening a Newton step</h3>
      <p>
        Choose a fixed 0 &lt; α ≤ 1 for the entire run. With α = 1 the update is
        the Newton-Raphson step.
      </p>
      <code>x_next = x − α f(x) / f′(x)</code>
      <p>
        For log(x) from 10, the full Newton step leaves the domain. With α =
        0.25 the first update gives x ≈ 4.24354. The dashed tangent shows the
        full direction. A cross marks the full proposal when it differs from the
        accepted step and fits in view. The solid segment on the axis shows the
        accepted displacement.
      </p>
      <h3>Reading the results</h3>
      <p>
        Convergence tracks |f(x)| against ε. A step can increase the residual.
        Damping does not guarantee convergence.
      </p>
    </>
  );
}
