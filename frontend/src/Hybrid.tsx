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
  const { full, alpha, backtracks, next, fx } = step;
  return (
    <section className="panel explanation" aria-label="Step explanation">
      <div>
        <h3>Step {index + 1} · Damped Newton</h3>
        <div className="equation">
          <Formula latex="x_{n+1}=x_n-\alpha\dfrac{f(x_n)}{f'(x_n)}" />
        </div>
      </div>
      <div>
        <h3>Line search</h3>
        <div className="values">
          <span>Full step x = {full ?? "—"}</span>
          <strong>Accepted α = {alpha ?? "—"}</strong>
          <span>Backtracks = {backtracks}</span>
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
            <p>
              {backtracks
                ? "Halving α produced a valid step with sufficient residual decrease."
                : "The first trial reduced the residual sufficiently."}
            </p>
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
        to a root, assuming continuity. Stop at an exact zero, |f(x)| ≤ ε or
        width ≤ ε. If both initial residuals already meet ε, use the width or an
        exact zero. A small residual alone does not guarantee a small error in
        x. A sign change across a pole may give a misleading result.
      </p>
    </>
  );
}

export function DampedGuide() {
  return (
    <>
      <h3>Shortening a Newton step</h3>
      <p>
        Start with 0 &lt; α₀ ≤ 1. Each iteration first tries α₀. The line search
        halves α up to 20 times if a trial leaves the domain or supported range,
        or the residual fails to decrease sufficiently.
      </p>
      <code>x_next = x − α f(x) / f′(x)</code>
      <p>
        For log(x) from 10, the full Newton step leaves the domain. Two halvings
        give α = 0.25. The dashed tangent shows the full direction. A cross
        marks the full proposal when it differs from the accepted step and fits
        in view. The solid segment on the axis shows the accepted displacement.
      </p>
      <h3>Reading the results</h3>
      <p>
        Convergence tracks |f(x)| against ε. Rejected function evaluations count
        toward the total. Only accepted updates count as iterations. Damping
        does not guarantee convergence.
      </p>
    </>
  );
}
