import { Formula } from "./Formula";
import { format, isSuccess, type SecantStep } from "./model";

export function SecantExplanation({
  step,
  index,
  status,
  tolerance,
}: {
  step: SecantStep;
  index: number;
  status: string;
  tolerance: number;
}) {
  const { previousX, previousFx, x, fx, next } = step;
  return (
    <section className="panel explanation" aria-label="Step explanation">
      <div>
        <h3>Step {index + 1} · Secant</h3>
        <div className="equation">
          <Formula
            latex={
              "x_{n+1}=x_n-\\dfrac{f(x_n)(x_n-x_{n-1})}{f(x_n)-f(x_{n-1})}"
            }
          />
        </div>
      </div>
      <div>
        <h3>{previousX === null ? "First point" : "Point pair"}</h3>
        <div className="values">
          {previousX !== null && (
            <span>
              f({previousX}) = {previousFx}
            </span>
          )}
          <strong>
            f({x}) = {fx}
          </strong>
        </div>
      </div>
      <div>
        <h3>{next === null ? "Stop · " + status : "Next estimate"}</h3>
        {next !== null ? (
          <>
            <p>The secant meets the x-axis at</p>
            <code>x = {next}</code>
            <p>Next x − x = {format(next - x)}</p>
          </>
        ) : isSuccess(status) ? (
          <>
            <p>
              {previousX === null
                ? "The first value already meets the tolerance."
                : "The residual meets the tolerance."}
            </p>
            <code>
              |f(x)| = {Math.abs(fx)} ≤ {tolerance}
            </code>
          </>
        ) : (
          <p>
            {status === "Zero denominator"
              ? "Both points have the same height. The horizontal secant cannot intersect the x-axis."
              : "No further update was accepted. See the run diagnosis above."}
          </p>
        )}
      </div>
    </section>
  );
}

export function SecantGuide() {
  return (
    <>
      <h3>Following the secant</h3>
      <p>
        Choose two distinct starting values near a root. The dashed line joins
        their points on the curve. Its intersection with the x-axis gives the
        next estimate. Keep the current point and the new estimate for the next
        pair.
      </p>
      <p>
        Try x^2 - 2 with 1 and 2. The first secant crosses at 4/3. Opposite
        signs are optional. Equal function values give a zero denominator.
      </p>
      <h3>Reading the results</h3>
      <p>
        Step 1 shows the starting pair unless the first value already meets the
        tolerance. Each accepted update counts as one iteration and uses one new
        function evaluation. Use Follow secant to keep the pair and the next
        estimate in view.
      </p>
      <p>
        Convergence plots |f(x)| for the current point. The solver stops when
        |f(x)| ≤ ε. This does not guarantee a small error in x. Estimates must
        stay within ±10¹².
      </p>
    </>
  );
}
