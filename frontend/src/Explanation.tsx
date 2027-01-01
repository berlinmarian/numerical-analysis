import { BrentExplanation, DampedExplanation } from "./Hybrid";
import { SecantExplanation } from "./Secant";
import { NewtonExplanation } from "./Newton";
import { Formula } from "./Formula";
import { format, type SolverStep } from "./model";

function number(n: number) {
  const [base, power] = String(n).split("e");
  const value = power ? base + " \\times 10^{" + power + "}" : base;
  return n < 0 ? "(" + value + ")" : value;
}

const reasons: Record<string, string> = {
  "Exact root": "The function evaluates to zero at the midpoint.",
  "Endpoint root":
    "The function evaluates to zero at an endpoint. No bisection is needed.",
  "Precision limit":
    "There is no representable midpoint between these two endpoints.",
  "Iteration limit":
    "The iteration limit was reached before the error bound met the tolerance.",
  "Check continuity":
    "The shrinking interval may contain a discontinuity. Verify continuity before using this estimate.",
};

export function Explanation({
  step,
  next,
  status,
  index,
  tolerance,
}: {
  step: SolverStep;
  next?: SolverStep;
  status: string;
  index: number;
  tolerance: number;
}) {
  if ("gx" in step) {
    const { x, gx, dgx, fx } = step;
    return (
      <section className="panel explanation" aria-label="Step explanation">
        <div>
          <h3>Step {index + 1} · Fixed point</h3>
          <code>
            x = {x}
            <br />
            g(x) = {gx}
          </code>
          <p>
            {step.next === null
              ? "Stop · " + status
              : "Move to g(x), then across to the diagonal."}
          </p>
        </div>
        <div>
          <h3>Local slope</h3>
          <code>g′(x) = {dgx ?? "undefined"}</code>
          <p>
            {dgx === null
              ? "The map can still be iterated without a derivative."
              : Math.abs(dgx) === 1
                ? "Unit slope magnitude is inconclusive."
                : Math.abs(dgx) < 1
                  ? "The map locally contracts small perturbations."
                  : "The map locally expands small perturbations."}
          </p>
        </div>
        <div>
          <h3>Fixed-point residual</h3>
          <code>
            |g(x) − x| = {format(Math.abs(fx))}
            <br />
            {Math.abs(fx) <= tolerance ? "≤" : ">"} ε = {tolerance}
          </code>
        </div>
      </section>
    );
  }
  if ("retained" in step) {
    const { a, b, fa, x, fx, retained, bound } = step;
    const left = Math.sign(fa) === Math.sign(fx);
    return (
      <section className="panel explanation" aria-label="Step explanation">
        <div>
          <h3>
            Step {status === "Endpoint root" ? 0 : index + 1} · Regula Falsi
          </h3>
          {status !== "Endpoint root" && (
            <Formula latex="x=\frac{af(b)-bf(a)}{f(b)-f(a)}" />
          )}
          <p>{step.reason}</p>
        </div>
        <div>
          <h3>Selected point</h3>
          <code>
            x = {x}
            <br />
            f(x) = {fx}
          </code>
          <p>
            {next ? "Continue with the retained interval." : "Stop · " + status}
          </p>
        </div>
        <div>
          <h3>{fx === 0 ? "Root found" : "Retained bracket"}</h3>
          <code>
            {fx === 0
              ? "x = " + x
              : "[" + (left ? x : a) + ", " + (left ? b : x) + "]"}
          </code>
          {fx !== 0 && (
            <p>
              Width {format(bound)} · {left ? "b" : "a"} held for {retained}{" "}
              {retained === 1 ? "step" : "steps"}.
            </p>
          )}
        </div>
      </section>
    );
  }
  if ("kind" in step)
    return (
      <BrentExplanation
        step={step}
        index={index}
        status={status}
        tolerance={tolerance}
      />
    );
  if ("alpha" in step)
    return (
      <DampedExplanation
        step={step}
        index={index}
        status={status}
        tolerance={tolerance}
      />
    );
  if ("previousX" in step)
    return (
      <SecantExplanation
        step={step}
        index={index}
        status={status}
        tolerance={tolerance}
      />
    );
  if ("dfx" in step)
    return (
      <NewtonExplanation
        step={step}
        status={status}
        index={index}
        tolerance={tolerance}
      />
    );
  const interval = next && "a" in next ? next : undefined;
  const { a, b, x, fx, fa, fb, bound } = step;
  const endpoint = status === "Endpoint root";
  const lower = Math.sign(fa) === Math.sign(fx);
  const matched = lower ? "a" : "b";
  const midpoint = "x = \\dfrac{" + number(a) + " + " + number(b) + "}{2}";
  return (
    <section className="panel explanation" aria-label="Step explanation">
      <div>
        <h3>
          {endpoint ? "Endpoint check" : "Step " + (index + 1) + " · Midpoint"}
        </h3>
        <div className="equation">
          <Formula
            latex={endpoint ? "x = " + (fa === 0 ? "a" : "b") : midpoint}
          />
          <span> = {x}</span>
        </div>
      </div>
      <div>
        <h3>Function values</h3>
        <div className="values">
          <span title={String(fa)}>f(a) = {format(fa)}</span>
          <strong title={String(fx)}>f(x) = {format(fx)}</strong>
          <span title={String(fb)}>f(b) = {format(fb)}</span>
        </div>
      </div>
      <div>
        <h3>{interval ? "Next interval" : "Stop · " + status}</h3>
        {interval ? (
          <>
            <p>
              f({matched}) and f(x) have the same sign. Replace {matched} with
              x.
            </p>
            <code>
              [{interval.a}, {interval.b}]
            </code>
          </>
        ) : (
          <p>
            {reasons[status] ?? (
              <>
                The error bound meets the tolerance.
                <br />
                <code>
                  {bound} ≤ {tolerance}
                </code>
              </>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
