import { useEffect, useRef, useState } from "react";
import { GitBranch, Play, X } from "lucide-react";
import {
  branchExpression,
  type Branch,
  seedBranch,
  stepNumber,
} from "./branch";
import {
  calculate,
  experimentInput,
  methods,
  type Calculation,
  type Method,
  type Fields,
} from "./model";
import { diagnose } from "./diagnosis";
import { DiagnosisPanel } from "./DiagnosisPanel";
import { Parameters } from "./Parameters";
import { Comparison, RunOverview } from "./Comparison";
import "./branches.css";

type Props = {
  saved: Branch[];
  setSaved: (branches: Branch[]) => void;
  method: Method;
  fields: Fields;
  trace: Calculation;
  index: number;
  select: (i: number) => void;
};
type Draft = Omit<Branch, "trace"> & { retryAdvice?: string };

export function Branches({
  method,
  fields,
  trace,
  index,
  select,
  saved,
  setSaved,
}: Props) {
  const [draft, setDraft] = useState<Draft>();
  const [active, setActive] = useState<number>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLSelectElement>(null);
  const comparison = useRef<HTMLDivElement>(null);
  const activeBranch = active === undefined ? undefined : saved[active];
  const issue = diagnose(trace, fields);
  const branchIssue =
    activeBranch && diagnose(activeBranch.trace, activeBranch.fields);
  const point = draft && trace.steps[draft.from];

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (activeBranch)
      comparison.current?.scrollIntoView?.({ block: "nearest" });
  }, [activeBranch]);

  function change(next?: Draft, selected?: number) {
    request.current?.abort();
    setBusy(false);
    setError("");
    setDraft(next);
    setActive(selected);
  }

  function open(selected?: number, retry = false) {
    const branch = selected === undefined ? undefined : saved[selected];
    const proposal = retry ? issue : undefined;
    const from =
      branch?.from ??
      (proposal ? (proposal.cycleStart ?? trace.steps.length - 1) : index);
    select(from);
    change(
      branch
        ? { from, method: branch.method, fields: branch.fields }
        : {
            from,
            method,
            retryAdvice: proposal?.advice,
            fields: {
              ...seedBranch(fields, trace, from, method),
              ...proposal?.changes,
            },
          },
      selected,
    );
    if (!branch)
      requestAnimationFrame(() => {
        const missing =
          editor.current?.form?.querySelector<HTMLInputElement>(
            "input:invalid",
          );
        (missing ?? editor.current)?.focus({ preventScroll: true });
        editor.current
          ?.closest(".branch-panel")
          ?.scrollIntoView?.({ block: "nearest" });
      });
  }
  async function runBranch(input: Draft) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const result = await calculate(
        experimentInput(input.method, input.fields),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setActive(saved.length);
      setSaved([
        ...saved,
        {
          from: input.from,
          method: input.method,
          fields: input.fields,
          trace: result,
        },
      ]);
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(
          reason instanceof Error ? reason.message : "Calculation failed.",
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <section className="branches" aria-label="Experiment branching">
      {issue && (
        <DiagnosisPanel
          trace={trace}
          issue={issue}
          inspect={(i) => {
            select(i);
            document
              .querySelector(".plot")
              ?.scrollIntoView?.({ block: "nearest" });
          }}
          retry={() => open(undefined, true)}
        />
      )}
      <div className="branch-tools">
        <button
          type="button"
          ref={trigger}
          className="outline"
          onClick={() => open()}
          aria-controls={draft ? "branch-editor" : undefined}
        >
          <GitBranch />
          Branch from step {stepNumber(trace, index)}
        </button>
        {saved.length > 0 && (
          <select
            aria-label="Saved branches"
            value={active ?? ""}
            onChange={(e) => open(+e.target.value)}
          >
            <option value="" disabled>
              Saved branches ({saved.length})
            </option>
            {saved.map((b, i) => (
              <option key={i} value={i}>
                #{i + 1} · Step {stepNumber(trace, b.from)} ·{" "}
                {methods[b.method]}
              </option>
            ))}
          </select>
        )}
      </div>
      {draft && point && (
        <div className="panel branch-panel" id="branch-editor">
          <div className="bar">
            <h2>
              <GitBranch />
              Experiment branch · Step {stepNumber(trace, draft.from)}
            </h2>
            <button
              aria-label="Close branch"
              onClick={() => {
                change();
                trigger.current?.focus();
              }}
            >
              <X />
            </button>
          </div>
          <div className="branch-body">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runBranch(draft);
              }}
            >
              <label>
                Branch method
                <select
                  ref={editor}
                  value={draft.method}
                  onChange={(e) => {
                    const target = e.target.value as Method;
                    change({
                      ...draft,
                      method: target,
                      fields: {
                        ...(target === "secant" || draft.method === "secant"
                          ? seedBranch(draft.fields, trace, draft.from, target)
                          : draft.fields),
                        function: branchExpression(
                          method,
                          target,
                          fields.function,
                        ),
                      },
                      retryAdvice: undefined,
                    });
                  }}
                >
                  {Object.entries(methods).map(([slug, name]) => (
                    <option key={slug} value={slug}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <Parameters
                prefix="Branch "
                method={draft.method}
                fields={draft.fields}
                edit={(key, value) =>
                  change({
                    ...draft,
                    fields: { ...draft.fields, [key]: value },
                    retryAdvice: undefined,
                  })
                }
              />
              <button className="run" disabled={busy}>
                <Play fill="currentColor" />
                {busy ? "Calculating…" : "Run branch"}
              </button>
              {error && <div role="alert">{error}</div>}
            </form>
            <div className="source-point">
              <h3>Source · {methods[method]}</h3>
              <code>
                {method === "fixed-point" ? "g(x)" : "f(x)"} = {fields.function}
              </code>
              {fields.function !== draft.fields.function && (
                <code>
                  Branch · {draft.method === "fixed-point" ? "g(x)" : "f(x)"} ={" "}
                  {draft.fields.function}
                </code>
              )}
              <code className="source-values">
                <span>x = {point.x}</span>{" "}
                <span>
                  {"gx" in point ? "g(x) − x" : "f(x)"} = {point.fx}
                </span>
              </code>
              {"previousX" in point && point.previousX !== null && (
                <code>Previous x = {point.previousX}</code>
              )}
              {"a" in point && (
                <code>
                  [a, b] = [{point.a}, {point.b}]
                </code>
              )}
              <p>
                {draft.retryAdvice ??
                  (draft.method === "fixed-point"
                    ? "Iterate g(x) and check |g(x) − x|. A map with the same fixed points can still diverge."
                    : draft.method === "regula-falsi"
                      ? "Choose a continuous interval with opposite endpoint signs. The secant selects the next point."
                      : draft.method === "brent"
                        ? "Choose a continuous interval with opposite endpoint signs. Brent checks the retained bracket width."
                        : draft.method === "damped-newton"
                          ? "Start at the selected x. Each line search begins at α₀ and shortens the step as needed."
                          : draft.method === "secant"
                            ? "Use two distinct values. The second is the current estimate. Each secant update reuses the latest point and checks |f(x)|."
                            : draft.method === "newton-raphson"
                              ? "Start from this x or enter another estimate. Newton-Raphson checks |f(x)| against the tolerance."
                              : "a" in point
                                ? "Start with this interval or change its bounds. Bisection checks the error bound along x."
                                : "Choose an interval with opposite signs at its endpoints. Adjacent estimates are filled in only if they bracket a possible root.")}
              </p>
              <p>
                Each run saves a separate branch until you edit or rerun the
                source, reset or leave this page.
              </p>
              {draft.from !== index && (
                <button className="outline" onClick={() => select(draft.from)}>
                  Show source step {stepNumber(trace, draft.from)}
                </button>
              )}
            </div>
          </div>
          {activeBranch && (
            <div ref={comparison}>
              <Comparison
                key={active}
                source={{ trace, fields, method, from: draft.from }}
                branch={activeBranch}
              />
              {saved.length >= 2 && (
                <RunOverview
                  source={{ trace, fields, method, from: draft.from }}
                  saved={saved}
                  active={active}
                />
              )}
              {branchIssue && (
                <DiagnosisPanel
                  trace={activeBranch.trace}
                  issue={branchIssue}
                />
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
