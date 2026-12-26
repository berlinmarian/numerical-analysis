import { CircleAlert, GitBranch, LocateFixed } from "lucide-react";
import { type Diagnosis } from "./diagnosis";
import type { Calculation } from "./model";

export function DiagnosisPanel({
  trace,
  issue,
  inspect,
  retry,
}: {
  trace: Calculation;
  issue: Diagnosis;
  inspect?: (index: number) => void;
  retry?: () => void;
}) {
  const { cycleStart } = issue;
  const end = trace.steps.length - 1;
  return (
    <section
      className="diagnosis"
      aria-label={retry ? "Run diagnosis" : "Branch diagnosis"}
    >
      <div>
        <h3>
          <CircleAlert />
          {retry ? "Source" : "Branch"} · {trace.status} · Step {end + 1}
        </h3>
        <p>{issue.evidence}</p>
        <p>
          <strong>Next trial</strong> {issue.advice}
        </p>
      </div>
      {inspect && retry && (
        <div className="diagnosis-actions">
          <button className="outline" onClick={() => inspect(end)}>
            <LocateFixed />
            Inspect step {end + 1}
          </button>
          {cycleStart !== undefined && (
            <button className="outline" onClick={() => inspect(cycleStart)}>
              Cycle start · Step {cycleStart + 1}
            </button>
          )}
          <button className="run" onClick={retry}>
            <GitBranch />
            Prepare retry
          </button>
        </div>
      )}
    </section>
  );
}
