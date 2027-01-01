import { CircleAlert } from "lucide-react";
import { format } from "./model";
import type { Method, Trace } from "./systemModel";

function pair(x: number, y: number) {
  return "(" + format(x) + ", " + format(y) + ")";
}

const advice: Record<string, string> = {
  "Iteration limit":
    "Inspect the residual trend. If it is decreasing, restart from the last point with a larger iteration limit.",
  "Undefined Jacobian":
    "A partial derivative is undefined. Move away from a corner or domain boundary.",
  "Update too small":
    "The squared displacement is at most 1e-16. Restart with a fresh approximation before dividing by a tiny step.",
  "Step tolerance":
    "The last step is small but the residual is still above tolerance. Check the equation scales or try another start.",
  "Range limit":
    "The proposed point exceeded the coordinate range. Try a start closer to a contour intersection.",
  "Precision limit":
    "The proposed update cannot change the stored coordinates. Check scaling and tolerance.",
  "Domain error":
    "The proposed point has no finite residual. Check both domains and choose another start.",
};

type Props = { trace: Trace; method: Method };

export function SystemSteps({
  trace,
  method,
  index,
  identity,
  tolerance,
}: { index: number; identity: boolean; tolerance: number } & Props) {
  const p = trace.steps[index],
    next = trace.steps[index + 1],
    prev = trace.steps[index - 1];
  const broyden = method === "broyden";
  const matrix = broyden ? "Bₖ" : "Jₖ";
  const status =
    broyden && trace.failure ? "Singular approximation" : trace.status;
  const change = prev ? p.residual - prev.residual : 0;
  return (
    <section
      aria-label="Step explanation"
      className="panel system-wide explanation"
    >
      <div>
        <h3>
          Step {index} · {broyden ? "Broyden" : "Newton"}
        </h3>
        <code>Fₖ = {pair(p.f, p.g)}</code>
        <p>
          {!p.matrix
            ? "No usable matrix was recorded."
            : !broyden
              ? "Evaluate both rows of Jₖ from the partial derivatives at this point."
              : !prev
                ? identity
                  ? "Start with the identity matrix."
                  : "Start with the Jacobian at the initial point."
                : "Apply a rank-one correction using the preceding step s and the change in F."}
        </p>
        {broyden && prev && p.matrix && (
          <code>Bₖ = Bₖ₋₁ + (ΔF − Bₖ₋₁s)sᵀ/(sᵀs)</code>
        )}
      </div>
      <div>
        <h3>{next ? "Solve for the next step" : "Stop · " + status}</h3>
        {next ? (
          <>
            <code>
              {matrix} s = {pair(-p.f, -p.g)}
              <br />s ≈ {pair(next.x - p.x, next.y - p.y)}
            </code>
            <p>Add s to the current estimate.</p>
            <code>xₖ₊₁ ≈ {pair(next.x, next.y)}</code>
          </>
        ) : (
          <p>
            {trace.status === "Converged"
              ? "Both equations meet the residual tolerance."
              : (advice[trace.status] ??
                "The linear system has no unique step. Inspect the matrix below.")}
          </p>
        )}
      </div>
      <div>
        <h3>Residual check</h3>
        <code>
          ‖Fₖ‖₂ = √(f² + g²)
          <br />
          {format(p.residual)} {p.residual <= tolerance ? "≤" : ">"} ε ={" "}
          {format(tolerance)}
        </code>
        <p>
          {!prev
            ? "The starting point is step 0."
            : change === 0
              ? "The residual is unchanged."
              : "The residual " +
                (change > 0 ? "increased" : "decreased") +
                " by " +
                format(Math.abs(change)) +
                " since step " +
                (index - 1) +
                "."}
        </p>
      </div>
    </section>
  );
}

export function SystemDiagnosis({
  trace,
  method,
  inspect,
  retry,
}: Props & { inspect: () => void; retry: () => void }) {
  if (trace.status === "Converged") return null;
  const last = trace.steps.length - 1,
    p = trace.steps[last];
  const b = method === "broyden";
  const issue = trace.failure;
  return (
    <aside className="diagnosis system-wide" aria-label="Failure diagnosis">
      <div>
        <h3>
          <CircleAlert />
          {issue && b ? "Singular Broyden approximation" : trace.status} · Step{" "}
          {last}
        </h3>
        <p>
          At {pair(p.x, p.y)}, ‖F‖₂ = {format(p.residual)}.
        </p>
        {issue && p.matrix ? (
          <>
            <code>
              {b ? "B" : "J"} = [{p.matrix.slice(0, 2).join(", ")} |{" "}
              {p.matrix.slice(2).join(", ")}] · −F = {pair(-p.f, -p.g)}
            </code>
            <p>
              Elimination encountered a {issue.cause}.{" "}
              {issue.consistent
                ? "The rows give dependent constraints. More than one step solves this linear system."
                : "The constraints on the step conflict. No step satisfies both rows at this precision."}
            </p>
            <p>
              {b
                ? "B is an approximation. Restart with a fresh Jacobian or change the initial matrix."
                : "Try a point where the two gradients are independent. If both equations have proportional gradients everywhere, check the equations."}
            </p>
          </>
        ) : (
          <p>{advice[trace.status]}</p>
        )}
      </div>
      <div className="diagnosis-actions">
        <button className="outline" onClick={inspect}>
          Inspect step {last}
        </button>
        <button className="run" onClick={retry}>
          Prepare retry
        </button>
      </div>
    </aside>
  );
}
