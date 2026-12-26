import { Formula } from "./Formula";
import { isSuccess, format, type NewtonStep } from "./model";

export function NewtonExplanation({
  step,
  index,
  status,
  tolerance,
}: {
  step: NewtonStep;
  index: number;
  status: string;
  tolerance: number;
}) {
  const { x, fx, dfx, next } = step;
  return (
    <section className="panel explanation" aria-label="Step explanation">
      <div>
        <h3>Step {index + 1} · Tangent</h3>
        <div className="equation">
          <Formula latex={"x_{n+1} = x_n - \\dfrac{f(x_n)}{f'(x_n)}"} />
        </div>
      </div>
      <div>
        <h3>Current point</h3>
        <div className="values">
          <span>x = {x}</span>
          <strong>f(x) = {fx}</strong>
          <span>f′(x) = {dfx ?? "undefined"}</span>
        </div>
      </div>
      <div>
        <h3>{next === null ? "Stop · " + status : "Next estimate"}</h3>
        {next !== null ? (
          <>
            <p>The tangent meets the x-axis at</p>
            <code>x = {next}</code>
            <p>Next x − x = {format(next - x)}</p>
          </>
        ) : !isSuccess(status) ? (
          <p>
            {status === "Cycle detected"
              ? "This point repeats an earlier step."
              : "No further update was accepted. See the run diagnosis above."}
          </p>
        ) : (
          <>
            <p>The residual meets the tolerance.</p>
            <code>
              |f(x)| = {Math.abs(fx)} ≤ {tolerance}
            </code>
          </>
        )}
      </div>
    </section>
  );
}

export function NewtonGuide() {
  return (
    <>
      <h3>Following the tangent</h3>
      <p>
        Start near a root of a differentiable function. The solver computes
        f′(x) by automatic differentiation. Each tangent gives the next estimate
        at its intersection with the x-axis.
      </p>
      <code>x_next = x − f(x) / f′(x)</code>
      <p>
        Step 1 shows the starting point. Each accepted update adds one row. The
        final row shows the stop reason. A zero or undefined slope can prevent
        an update. Try x^3 - 2*x + 2 from 0 to see a cycle.
      </p>
      <h3>Reading the results</h3>
      <p>
        Convergence plots |f(x)| on a logarithmic scale. The solver stops when
        |f(x)| ≤ ε. A small residual alone gives no bound on the distance to a
        root. Estimates must stay within ±10¹².
      </p>
      <p>
        Use Follow tangent to zoom in on the current update. Select a step in
        the table or graph to inspect its values.
      </p>
    </>
  );
}
