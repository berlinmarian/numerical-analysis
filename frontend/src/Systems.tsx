import type { Breakpoint } from "./breakpoints";
import { logScale, LogGrid } from "./LogGrid";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  Play,
  Pause,
  Bug,
  Circle,
  GitBranch,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  ChartSpline,
  Table2,
  Download,
} from "lucide-react";
import { Navigation, systemNames } from "./Navigation";
import { format } from "./model";
import "./systems.css";

import { SystemDiagnosis, SystemSteps } from "./SystemSteps";
import { SystemEditor, SystemRuns, runLabel } from "./SystemBranches";
import { Contours } from "./SystemContours";
import { Debugger } from "./Debugger";
import { useFramePlayback } from "./usePlayback";
import {
  numberField,
  type SystemBranch,
  defaults,
  solveSystem,
  systemFrames,
  type SystemFields,
  type Method,
  type Trace,
  type Result,
  type Point,
} from "./systemModel";
const labels = {
  f: "f(x, y) = 0",
  g: "g(x, y) = 0",
  x0: "Starting x₀",
  y0: "Starting y₀",
  tolerance: "Tolerance (ε)",
  limit: "Max iterations",
};

export function Systems({ method }: { method: Method }) {
  const [fields, setFields] = useState(defaults);
  const [input, setInput] = useState(defaults);
  const [data, setData] = useState<Result>();
  const [error, setError] = useState("");
  const [selected, choose] = useState(method);
  const [branches, saveBranches] = useState<SystemBranch[]>([]);
  const [active, setActive] = useState(0);
  const [initialStep, startAt] = useState(0);
  const [visit, revisit] = useState(0);
  const savedRules = useRef(new WeakMap<Trace, Breakpoint[]>()).current;
  const current = active ? branches[active - 1] : undefined;
  const result = current?.data ?? data;
  const params = current?.fields ?? input;

  useEffect(() => {
    const controller = new AbortController();
    setData(undefined);
    setError("");
    solveSystem(input, controller.signal)
      .then((r) => {
        if (!controller.signal.aborted) setData(r);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [input]);
  useEffect(() => {
    if (!branches.length) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [branches.length]);

  function start(next: SystemFields) {
    if (
      branches.length &&
      !confirm("Discard saved branches and start a new experiment?")
    )
      return;
    saveBranches([]);
    setActive(0);
    startAt(0);
    setFields(next);
    setInput({ ...next });
  }
  function changeMethod(m: Method) {
    choose(m);
    history.replaceState(null, "", "/methods/" + m);
  }
  function open(run: number, m: Method, step: number, all = branches) {
    revisit((n) => n + 1);
    setActive(run);
    setFields(run ? all[run - 1].fields : input);
    changeMethod(m);
    startAt(step);
    document
      .querySelector(".system-graph")
      ?.scrollIntoView({ block: "nearest" });
  }
  useEffect(() => {
    document.title = systemNames[selected] + " · Numerical Analysis";
  }, [selected]);
  const trace = selected === "broyden" ? result?.broyden : result?.newton;
  return (
    <>
      <Navigation method={selected} />
      <main className="systems">
        <div className="heading">
          <div>
            <div className="category">Nonlinear Systems</div>
            <h1>{systemNames[selected]}</h1>
          </div>
          {branches.length > 0 && (
            <div className="heading-tools">
              <strong>{runLabel(active)}</strong>
              {current && (
                <button
                  className="outline"
                  onClick={() =>
                    open(
                      current.source.run,
                      current.source.method,
                      current.source.step,
                    )
                  }
                >
                  {current.source.run ? "Back to parent" : "Back to original"}
                </button>
              )}
            </div>
          )}
        </div>
        <div className="work">
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              start(fields);
            }}
          >
            <div className="bar">
              <h2>
                <SlidersHorizontal />
                Parameters
              </h2>
              <button
                type="button"
                className="examples"
                onClick={() => {
                  start(defaults);
                }}
              >
                Thesis example
              </button>
            </div>
            <div className="inputs">
              {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
                <label
                  className={k === "f" || k === "g" ? "system-wide" : ""}
                  key={k}
                >
                  {labels[k]}
                  <input
                    required
                    pattern=".*\S.*"
                    maxLength={160}
                    spellCheck={false}
                    value={fields[k]}
                    onChange={(e) =>
                      setFields({ ...fields, [k]: e.target.value })
                    }
                  />
                </label>
              ))}
              <label className="system-wide">
                Broyden initial matrix (B₀)
                <select
                  value={fields.identity ? "identity" : "jacobian"}
                  onChange={(e) =>
                    setFields({
                      ...fields,
                      identity: e.target.value === "identity",
                    })
                  }
                >
                  <option value="jacobian">Jacobian at starting point</option>
                  <option value="identity">Identity matrix</option>
                </select>
              </label>
              <div className="actions">
                <button className="run">
                  <Play />
                  Run experiment
                </button>
              </div>
            </div>
          </form>
          {error ? (
            <p role="alert">{error}</p>
          ) : trace && data && result ? (
            <Results
              key={visit + ":" + selected}
              savedRules={savedRules}
              data={result}
              fields={params}
              active={active}
              initialStep={initialStep}
              trace={trace}
              selected={selected}
              choose={(m) => {
                if (m !== selected) {
                  startAt(0);
                  changeMethod(m);
                }
              }}
              save={(branch) => {
                const all = [...branches, branch];
                saveBranches(all);
                open(all.length, branch.method, 0, all);
              }}
            />
          ) : (
            <p>Calculating…</p>
          )}
          {data && (
            <SystemRuns
              original={{ fields: input, data }}
              branches={branches}
              current={active}
              open={open}
            />
          )}
        </div>
        {Object.keys(fields).some(
          (k) =>
            fields[k as keyof typeof fields] !==
            params[k as keyof typeof params],
        ) && (
          <p role="status">
            Inputs changed. Run the experiment to update both methods.
          </p>
        )}
      </main>
    </>
  );
}

function Results({
  data,
  fields,
  active,
  initialStep,
  savedRules,
  save,
  trace,
  selected,
  choose,
}: {
  data: Result;
  fields: SystemFields;
  active: number;
  initialStep: number;
  savedRules: WeakMap<Trace, Breakpoint[]>;
  save: (branch: SystemBranch) => void;
  trace: Trace;
  selected: Method;
  choose: (m: Method) => void;
}) {
  const tolerance = numberField(fields.tolerance);
  const frames = useMemo(
    () => systemFrames(trace, tolerance),
    [trace, tolerance],
  );
  const playback = useFramePlayback(frames, initialStep, savedRules.get(trace));
  useEffect(() => {
    savedRules.set(trace, playback.rules);
  }, [savedRules, trace, playback.rules]);
  const {
    index,
    playing,
    select,
    togglePlay,
    toggleDebugger,
    open: debug,
    rules,
    stops,
    toggleStep,
  } = playback;
  const { steps } = trace;
  const last = steps.length - 1,
    p = steps[index];
  const [convergence, setConvergence] = useState(false);
  const [draft, setDraft] = useState<{ step: number; fields: SystemFields }>();
  function branch(step: number, retry = false) {
    select(step);
    const point = steps[step];
    const singular = retry && !!trace.failure;
    setDraft({
      step,
      fields: {
        ...fields,
        x0: singular && selected === "newton-system" ? "" : String(point.x),
        y0: String(point.y),
        identity:
          singular && selected === "broyden"
            ? !fields.identity
            : fields.identity,
        limit:
          retry && trace.status === "Iteration limit"
            ? String(Math.min(500, Number(fields.limit) * 2))
            : fields.limit,
      },
    });
  }
  const csv = [
    "k,x,y,f,g,residual,step_norm",
    ...steps.map((s, i) =>
      [i, s.x, s.y, s.f, s.g, s.residual, s.stepNorm].join(","),
    ),
  ].join("\n");
  return (
    <>
      <section className="panel system-graph">
        <div className="bar">
          <h2>
            <ChartSpline />
            {convergence ? "Convergence" : "Zero contours"}
          </h2>
          <button
            className="examples"
            onClick={() => setConvergence(!convergence)}
          >
            {convergence ? "Zero contours" : "Convergence"}
          </button>
        </div>
        <div className="system-body">
          {convergence && (
            <Residuals steps={steps} tolerance={tolerance} index={index} />
          )}
          <div hidden={convergence}>
            <Contours
              hidden={convergence}
              fields={fields}
              data={data}
              steps={steps}
              index={index}
            />
          </div>
          <div className="system-detail">
            <strong>Current estimate</strong>
            <p>
              x = {format(p.x)}
              <br />y = {format(p.y)}
            </p>
            <strong>
              {selected === "broyden" ? "Approximation Bₖ" : "Jacobian Jₖ"}
            </strong>
            {p.matrix ? (
              <div className="matrix">
                {p.matrix.map((v, i) => (
                  <span key={i} title={String(v)}>
                    {format(v, 5)}
                  </span>
                ))}
              </div>
            ) : (
              <p>Unavailable</p>
            )}
            <strong>Residual ‖Fₖ‖₂</strong>
            <p>{format(p.residual)}</p>
            <strong>Last step ‖Δx‖₂</strong>
            <p>{p.stepNorm === null ? "—" : format(p.stepNorm)}</p>
          </div>
        </div>
        <div className="transport">
          <button
            aria-label="Previous step"
            disabled={!index}
            onClick={() => select(index - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label={playing ? "Pause" : "Play"}
            disabled={!last}
            onClick={togglePlay}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button
            aria-label="Next step"
            disabled={index === last}
            onClick={() => select(index + 1)}
          >
            <ChevronRight />
          </button>
          <input
            aria-label="Iteration"
            type="range"
            min={0}
            max={last}
            value={index}
            disabled={!last}
            onChange={(e) => select(+e.target.value)}
          />
          <span>
            {index} / {last}
          </span>
        </div>
      </section>
      <div className="system-wide system-actions heading-tools">
        <button
          className="outline"
          aria-expanded={debug}
          onClick={toggleDebugger}
        >
          <Bug />
          Debugger
        </button>
        <button className="outline" onClick={() => branch(index)}>
          <GitBranch />
          Branch from step {index}
        </button>
      </div>
      {debug && <Debugger playback={playback} onClose={toggleDebugger} />}
      <SystemSteps
        trace={trace}
        method={selected}
        index={index}
        tolerance={tolerance}
        identity={fields.identity}
      />
      <SystemDiagnosis
        trace={trace}
        method={selected}
        inspect={() => {
          select(last);
          setConvergence(false);
          document
            .querySelector(".system-graph")
            ?.scrollIntoView({ block: "nearest" });
        }}
        retry={() => branch(last, true)}
      />
      {draft && (
        <div className="system-wide branches">
          <SystemEditor
            key={draft.step + JSON.stringify(draft.fields)}
            fields={draft.fields}
            source={{ run: active, step: draft.step, method: selected }}
            onClose={() => setDraft(undefined)}
            save={save}
          />
        </div>
      )}
      <section className="system-wide panel">
        <div className="bar">
          <h2>Compare results</h2>
        </div>
        {(["newton-system", "broyden"] as const).map((m) => {
          const run = m === "broyden" ? data.broyden : data.newton;
          const end = run.steps[run.steps.length - 1];
          return (
            <button
              key={m}
              aria-pressed={m === selected}
              className="system-result"
              onClick={() => choose(m)}
            >
              <b>{m === "broyden" ? "Broyden" : "Newton"}</b>
              <span>
                {m === "broyden" && run.failure
                  ? "Singular approximation"
                  : run.status}
              </span>
              <span>{run.steps.length - 1} iterations</span>
              <span>
                ({format(end.x, 10)}, {format(end.y, 10)})
              </span>
              <span>‖F‖ = {format(end.residual)}</span>
            </button>
          );
        })}
        <p className="system-note">
          Select a method to inspect its steps. Newton solves Jₖ Δx = −Fₖ at
          each point. Broyden updates Bₖ using the change in F. Only a residual
          within tolerance is marked converged.
        </p>
      </section>
      <section className="system-wide panel history">
        <div className="bar">
          <h2>
            <Table2 />
            Iteration history
          </h2>
          <a
            download={selected + ".csv"}
            href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
          >
            <Download />
            Export CSV
          </a>
        </div>
        <div className="scroll">
          <table className={debug ? "debug-table" : ""}>
            <thead>
              <tr>
                {debug && <th>Break</th>}
                {["k", "x", "y", "f", "g", "‖F‖₂", "‖Δx‖₂"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {steps.map((s, i) => (
                <tr
                  key={i}
                  data-stop={debug && stops.has(i) ? true : undefined}
                  aria-current={i === index}
                  onClick={() => select(i)}
                >
                  {debug && (
                    <td>
                      <button
                        aria-label={"Breakpoint at step " + i}
                        aria-pressed={rules.some(
                          (rule) =>
                            rule.enabled && rule.condition === "step == " + i,
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStep(i);
                        }}
                      >
                        <Circle />
                      </button>
                    </td>
                  )}
                  <td>
                    <button aria-label={"Show step " + i}>{i}</button>
                  </td>
                  {[s.x, s.y, s.f, s.g, s.residual, s.stepNorm].map((v, j) => (
                    <td key={j} title={v?.toString()}>
                      {v === null ? "—" : format(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function Residuals({
  steps,
  tolerance,
  index,
}: {
  steps: Point[];
  tolerance: number;
  index: number;
}) {
  const scale = logScale(
    400,
    320,
    steps.length,
    steps.map((s) => s.residual),
    tolerance,
  );
  const current = steps[index];
  return (
    <div className="system-chart">
      <svg
        role="img"
        aria-label="Residual norms by iteration"
        viewBox="0 0 400 320"
      >
        <text x="55" y="28">
          ‖Fₖ‖₂
        </text>
        <LogGrid scale={scale} first={0} label="k" />
        <path
          d={"M" + scale.left + " " + scale.y(tolerance) + "H" + scale.right}
          stroke="#435567"
          strokeDasharray="6 4"
        />
        <polyline
          points={steps
            .map((s, k) => scale.x(k) + "," + scale.y(s.residual))
            .join(" ")}
          fill="none"
          stroke="#008de1"
          strokeWidth="2"
        />
        <circle
          className="system-point"
          cx={scale.x(index)}
          cy={scale.y(current.residual)}
          r="5"
          fill="#ac4d0c"
        />
      </svg>
      <b>━ ‖Fₖ‖₂</b>　┅ ε = {format(tolerance)}
    </div>
  );
}
