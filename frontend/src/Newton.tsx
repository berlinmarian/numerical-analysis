import { Formula } from "./Formula";
import { format, type NewtonStep } from "./model";

export const newtonWarnings: Record<string, string> = {
  "Zero derivative":
    "The tangent is horizontal. Try a starting value with a nonzero slope.",
  "Undefined slope":
    "The derivative is undefined or non-finite here. Choose a smooth starting point.",
  "Cycle detected":
    "The same x has been visited twice. Further updates would repeat the cycle. Try another starting value.",
  "Domain error":
    "The tangent leads to a point where f(x) is undefined or overflows. Try a different starting value.",
  "Precision limit":
    "The update rounds back to the same x before the residual reaches tolerance.",
  "Range limit":
    "The next estimate is non-finite or outside the supported range of ±10¹². Check the slope and starting value.",
  "Iteration limit":
    "The residual is still above tolerance. Check the convergence plot before increasing the limit.",
};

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
        ) : newtonWarnings[status] ? (
          <p>
            {status === "Cycle detected"
              ? "This point repeats an earlier step."
              : "No further update was accepted. See the final result below."}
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
