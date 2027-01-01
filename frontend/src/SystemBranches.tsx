import { useEffect, useRef, useState } from "react";
import { GitBranch, Play, X } from "lucide-react";
import { systemNames } from "./Navigation";
import { format } from "./model";
import {
  solveSystem,
  type SystemBranch,
  type SystemFields,
  type BranchSource,
  type Method,
  type SystemRun,
} from "./systemModel";

export const runLabel = (i: number) => (i ? "Branch #" + i : "Original");
export function shortName(m: Method) {
  return m === "broyden" ? "Broyden" : "Newton";
}

export function SystemRuns({
  original,
  branches,
  current,
  open,
}: {
  original: SystemRun;
  branches: SystemBranch[];
  current: number;
  open: (run: number, method: Method, step: number) => void;
}) {
  if (!branches.length) return null;
  return (
    <section
      className="panel system-wide system-runs"
      aria-label="Saved branches"
    >
      <div className="bar">
        <h2>
          <GitBranch />
          Saved branches
        </h2>
      </div>
      {branches.map((branch, i) => {
        const { run, method, step } = branch.source;
        const parent = run ? branches[run - 1] : original;
        const base =
          method === "broyden" ? parent.data.broyden : parent.data.newton;
        const fork =
          branch.method === "broyden"
            ? branch.data.broyden
            : branch.data.newton;
        const end = fork.steps[fork.steps.length - 1];
        const baseEnd = base.steps[base.steps.length - 1];
        return (
          <div key={i}>
            <button className="outline" onClick={() => open(run, method, step)}>
              {runLabel(run)} · {shortName(method)} · Step {step}
            </button>
            <span>
              Source · {base.steps.length - 1 - step} remaining · {base.status}{" "}
              · ‖F‖ = <code>{format(baseEnd.residual)}</code>
              <br />
              Branch · {fork.steps.length - 1} updates · {fork.status} · ‖F‖ ={" "}
              <code>{format(end.residual)}</code>
            </span>
            <button
              className="outline"
              aria-pressed={current === i + 1}
              onClick={() => open(i + 1, branch.method, 0)}
            >
              Branch #{i + 1} · {shortName(branch.method)}
            </button>
          </div>
        );
      })}
    </section>
  );
}

type Props = {
  source: BranchSource;
  fields: SystemFields;
  onClose: () => void;
  save: (branch: SystemBranch) => void;
};
export function SystemEditor({ source, fields, onClose, save }: Props) {
  const [draft, edit] = useState(fields);
  const [method, choose] = useState(source.method);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const first = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const missing =
      first.current?.form?.querySelector<HTMLInputElement>("input:invalid");
    (missing ?? first.current)?.focus();
    return () => request.current?.abort();
  }, []);
  async function run() {
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setBusy(true);
    try {
      const data = await solveSystem(draft, controller.signal);
      if (!controller.signal.aborted)
        save({ fields: draft, data, source, method });
    } catch (e) {
      if (!controller.signal.aborted) {
        setError((e as Error).message);
        setBusy(false);
      }
    }
  }
  return (
    <div className="panel branch-panel">
      <div className="bar">
        <h2>
          <GitBranch />
          Branch · Step {source.step}
        </h2>
        <button aria-label="Close branch" onClick={onClose}>
          <X />
        </button>
      </div>
      <div className="branch-body">
        <form
          aria-label="Branch parameters"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void run();
          }}
        >
          <label>
            Branch method
            <select
              disabled={busy}
              value={method}
              ref={first}
              onChange={(e) => choose(e.target.value as Method)}
            >
              {Object.entries(systemNames).map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {(["x0", "y0", "tolerance", "limit"] as const).map((k) => (
            <label key={k}>
              Branch{" "}
              {
                {
                  x0: "x₀",
                  y0: "y₀",
                  tolerance: "tolerance",
                  limit: "max iterations",
                }[k]
              }
              <input
                required
                disabled={busy}
                value={draft[k]}
                onChange={(e) => edit({ ...draft, [k]: e.target.value })}
              />
            </label>
          ))}
          {method === "broyden" && (
            <label className="system-wide">
              Branch B₀
              <select
                disabled={busy}
                value={draft.identity ? "identity" : "jacobian"}
                onChange={(e) =>
                  edit({ ...draft, identity: e.target.value === "identity" })
                }
              >
                <option value="jacobian">Jacobian at starting point</option>
                <option value="identity">Identity matrix</option>
              </select>
            </label>
          )}
          <button disabled={busy} className="run">
            <Play />
            {busy ? "Running…" : "Run branch"}
          </button>
          {error && <div role="alert">{error}</div>}
        </form>
        <div className="source-point">
          <h3>
            {runLabel(source.run)} · {shortName(source.method)}
          </h3>
          <code>{fields.f} = 0</code>
          <code>{fields.g} = 0</code>
          {!fields.x0 && (
            <p>
              Enter a new starting x₀ and check y₀. The previous Jacobian was
              singular.
            </p>
          )}
          <p>
            The equations stay fixed. Edit the starting coordinates or solver
            settings to test an alternative. Both methods run from the new
            start.
          </p>
          {method === "broyden" && (
            <p>
              Broyden starts with a fresh B₀. Earlier rank-one updates stay with
              the source run.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
