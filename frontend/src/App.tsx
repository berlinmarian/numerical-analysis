import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Bug,
  Circle,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Download,
  List,
  Menu,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Table2,
  X,
} from "lucide-react";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import {
  examples,
  newtonExamples,
  secantExamples,
  initial,
  format,
  measure,
  calculate,
  experimentInput,
  type ExperimentInput,
  methods,
  iterations,
  isSuccess,
  type Fields,
  type Calculation,
  type Method,
  type SolverStep,
} from "./model";
import { Parameters } from "./Parameters";
import { Branches } from "./Branches";
import type { Branch } from "./branch";
import { SecantGuide } from "./Secant";
import { NewtonGuide } from "./Newton";
import { Preview } from "./Formula";
import { Explanation } from "./Explanation";
import { Debugger } from "./Debugger";
import { usePlayback, type Playback } from "./usePlayback";
import { Plot } from "./Plot";
import "./style.css";
import "./debugger.css";

function Results({
  trace,
  playback,
}: {
  trace: Calculation;
  playback: Playback;
}) {
  const { index, select, toggleStep, rules, stops } = playback;
  const debug = playback.open && trace.steps.length > 1;
  const { steps, status } = trace;
  const last = steps[steps.length - 1],
    endpoint = status === "Endpoint root";
  const openMethod = "next" in last;
  const secant = "previousX" in last;
  const warning = !isSuccess(status);
  const uncertain = status === "Check continuity";
  const metric = openMethod
    ? "|f(x)|"
    : uncertain
      ? "Interval radius"
      : "Error bound";
  // Keep the displayed estimate inside the reported bracket, even after zooming to very small tolerances.
  const rounded = format(last.x, 10);
  const estimate =
    openMethod || Math.abs(Number(rounded) - last.x) > last.bound / 10
      ? String(last.x)
      : rounded;
  const columns = secant
    ? ["Previous x", "f(previous x)", "x", "f(x)", "Next x"]
    : openMethod
      ? ["x", "f(x)", "f′(x)", "Next x", "Δx from prev."]
      : [
          "Lower (a)",
          "Upper (b)",
          endpoint ? "Root (x)" : "Midpoint (x)",
          "f(x)",
          metric,
        ];
  const values = (s: SolverStep, i: number) =>
    "previousX" in s
      ? [s.previousX, s.previousFx, s.x, s.fx, s.next]
      : "dfx" in s
        ? [s.x, s.fx, s.dfx, s.next, i ? s.x - steps[i - 1].x : null]
        : [s.a, s.b, s.x, s.fx, s.bound];
  const csv = [
    secant
      ? "step,previous_x,previous_fx,x,f(x),next_x"
      : openMethod
        ? "step,x,f(x),dfx,next_x,dx_from_previous"
        : "iteration,a,b,x,f(x)," +
          (uncertain ? "interval_radius" : "error_bound"),
    ...steps.map((s, i) => [endpoint ? 0 : i + 1, ...values(s, i)].join(",")),
  ].join("\n");
  const finalMetric = measure(last);
  const lastChange =
    steps.length > 1 ? Math.abs(last.x - steps[steps.length - 2].x) : null;
  const summaryValue = openMethod ? lastChange : last.fx;
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = scroller.current!;
    const row = box.querySelector<HTMLElement>("[aria-current=true]")!;
    if (
      row.offsetTop < box.scrollTop + 40 ||
      row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight
    )
      box.scrollTop = row.offsetTop - 80;
  }, [index]);
  return (
    <>
      <section
        className="panel summary"
        aria-label="Final result"
        aria-live="polite"
      >
        <div>
          Status
          <strong className={warning ? "warning" : "success"}>
            {warning ? <CircleAlert /> : <CircleCheck />}
            {status}
          </strong>
        </div>
        <div>
          {openMethod && warning
            ? "Last x"
            : warning
              ? "Last midpoint"
              : "Root estimate"}
          <strong title={String(last.x)}>{estimate}</strong>
        </div>
        <div>
          {openMethod ? "Last |Δx|" : "f(x) at estimate"}
          <strong title={summaryValue?.toString()}>
            {summaryValue === null ? "—" : format(summaryValue)}
          </strong>
        </div>
        <div>
          {metric}
          <strong title={String(finalMetric)}>{format(finalMetric)}</strong>
        </div>
        <div>
          Iterations
          <strong>{iterations(trace)}</strong>
        </div>
      </section>
      <section className="panel history">
        <div className="bar">
          <h2>
            <Table2 />
            Iteration history
          </h2>
          {trace.evaluations !== undefined && (
            <span
              className="evaluations"
              title="Solver calls, including starting points and failed evaluations. Plot samples are excluded."
            >
              Function evaluations · {trace.evaluations}
            </span>
          )}
          <a
            download={
              secant
                ? "secant.csv"
                : openMethod
                  ? "newton-raphson.csv"
                  : "bisection.csv"
            }
            href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
          >
            <Download />
            Export CSV
          </a>
        </div>
        <div className="scroll" ref={scroller}>
          <table className={debug ? "debug-table" : undefined}>
            <thead>
              <tr>
                {debug && <th>Break</th>}
                <th>Step</th>
                {columns.map((label) => (
                  <th key={label}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {steps.map((s, i) => (
                <tr
                  key={i}
                  aria-current={index === i}
                  data-stop={debug && stops.has(i) ? true : undefined}
                  onClick={() => select(i)}
                >
                  {debug && (
                    <td>
                      <button
                        aria-label={"Breakpoint at step " + (i + 1)}
                        title={"Toggle breakpoint at step " + (i + 1)}
                        aria-pressed={rules.some(
                          (rule) =>
                            rule.enabled &&
                            rule.condition === "step == " + (i + 1),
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
                    <button aria-label={"Show step " + (endpoint ? 0 : i + 1)}>
                      {endpoint ? 0 : i + 1}
                    </button>
                  </td>
                  {values(s, i).map((v, j) => (
                    <td title={v === null ? undefined : String(v)} key={j}>
                      {v === null ? "—" : format(v, 10)}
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

export function App() {
  const path = location.pathname.replace(/\/$/, "");
  const method =
    (Object.keys(methods) as Method[]).find(
      (slug) => path === "/methods/" + slug,
    ) ?? "bisection";
  const newton = method === "newton-raphson";
  const secant = method === "secant";
  const choices = secant ? secantExamples : newton ? newtonExamples : examples;
  const defaults = { ...initial, ...choices[0] };
  const title = methods[method];
  const [fields, setFields] = useState<Fields>(defaults);
  const [run, setRun] = useState<{
    input: ExperimentInput;
    trace: Calculation;
    id: number;
  }>();
  const [saved, setSaved] = useState<Branch[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const playback = usePlayback(run?.trace, +fields.tolerance);
  const { index, select, playing } = playback;
  const [open, setOpen] = useState(false);
  const guide = useRef<HTMLDialogElement>(null);
  const debuggerButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const request = useRef(0);

  useEffect(() => {
    if (!saved.length) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saved.length]);

  function discardBranches() {
    if (!saved.length) return true;
    if (
      !window.confirm(
        `Discard ${saved.length} saved branch${saved.length === 1 ? "" : "es"}? Changing the source removes these runs from memory.`,
      )
    )
      return false;
    setSaved([]);
    return true;
  }

  async function solve(values: Fields, reset = false) {
    if (!discardBranches()) return;
    const id = ++request.current;
    setFields(values);
    if (reset) playback.reset();
    else select(0);
    setRun(undefined);
    setBusy(true);
    setError("");
    try {
      const input = experimentInput(method, values);
      const trace = await calculate(input);
      if (request.current !== id) return;
      setRun({ trace, input, id });
    } catch (e) {
      if (request.current !== id) return;
      setRun(undefined);
      setError(e instanceof Error ? e.message : "Calculation failed.");
    } finally {
      if (request.current === id) setBusy(false);
    }
  }

  useEffect(() => {
    document.title = title + " · Numerical Analysis";
    void solve(defaults);
    function outside(e: PointerEvent) {
      if (!picker.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  function edit(key: keyof Fields, value: string) {
    if (!discardBranches()) return;
    select(0);
    setFields({ ...fields, [key]: value });
    setError("");
    setRun(undefined);
    request.current++;
    setBusy(false);
  }

  return (
    <>
      <header>
        <nav>
          <button
            aria-label="Open methods"
            title="Methods"
            onClick={() => menu.current?.showModal()}
          >
            <Menu />
          </button>
          <img width="33" height="33" src="/mark.svg" alt="" />
          <span>Numerical Analysis</span>
          <a
            href="https://github.com/berlinmarian/numerical-analysis"
            target="_blank"
            rel="noreferrer"
          >
            GitHub <ArrowUpRight />
          </a>
        </nav>
      </header>
      <main>
        <div className="heading">
          <div>
            <div className="category">Root finding</div>
            <h1>{title}</h1>
          </div>
          <div className="heading-tools">
            <button
              ref={debuggerButton}
              className="outline"
              aria-expanded={!!run && playback.open}
              aria-controls="debugger"
              disabled={!run}
              onClick={playback.toggleDebugger}
            >
              <Bug />
              Debugger
            </button>
            <button
              className="outline"
              onClick={() => guide.current?.showModal()}
            >
              <BookOpen />
              Method guide
            </button>
          </div>
        </div>
        <div className="work">
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              void solve(fields);
            }}
          >
            <div className="bar">
              <h2>
                <SlidersHorizontal />
                Parameters
              </h2>
              <div ref={picker}>
                <button
                  type="button"
                  className="examples"
                  aria-expanded={open}
                  onClick={() => setOpen(!open)}
                >
                  Examples <ChevronDown />
                </button>
                {open && (
                  <div className="dropdown">
                    {choices.map((ex) => (
                      <button
                        type="button"
                        key={ex.function}
                        onClick={() => {
                          setOpen(false);
                          void solve({ ...initial, ...ex });
                        }}
                      >
                        {ex.function}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="inputs">
              <div className="function">
                <label htmlFor="fn">Function f(x)</label>
                <button
                  aria-label="Function syntax"
                  title="Function syntax"
                  type="button"
                  onClick={() => guide.current?.showModal()}
                >
                  <CircleHelp />
                </button>
                <input
                  id="fn"
                  aria-describedby="preview"
                  required
                  spellCheck={false}
                  autoComplete="off"
                  value={fields.function}
                  maxLength={160}
                  onChange={(e) => edit("function", e.target.value)}
                />
                <Preview key={fields.function} expression={fields.function} />
              </div>
              <Parameters method={method} fields={fields} edit={edit} />
              <div className="actions">
                <button className="run" disabled={busy}>
                  <Play fill="currentColor" />
                  {busy ? "Calculating…" : "Run calculation"}
                </button>
                <button
                  type="button"
                  className="outline"
                  onClick={() => void solve(defaults, true)}
                >
                  <RotateCcw />
                  Reset
                </button>
              </div>
            </div>
          </form>
          {run ? (
            <Plot
              key={run.id}
              fn={run.input.parameters.function}
              tolerance={run.input.parameters.tolerance}
              playing={playing}
              togglePlay={playback.togglePlay}
              trace={run.trace}
              index={index}
              select={select}
            />
          ) : (
            <section className="panel empty">
              {error ? (
                <div role="alert">
                  <CircleAlert />
                  {error}
                </div>
              ) : (
                <p>
                  {busy
                    ? "Calculating…"
                    : "Run the calculation to plot your function and inspect each step."}
                </p>
              )}
            </section>
          )}
        </div>
        {run && (
          <>
            {playback.open && (
              <Debugger
                playback={playback}
                onClose={() => {
                  playback.toggleDebugger();
                  debuggerButton.current?.focus();
                }}
              />
            )}
            <Branches
              key={run.id}
              saved={saved}
              setSaved={setSaved}
              method={method}
              fields={fields}
              trace={run.trace}
              index={index}
              select={select}
            />
            <Explanation
              step={run.trace.steps[index]}
              status={run.trace.status}
              next={run.trace.steps[index + 1]}
              index={index}
              tolerance={run.input.parameters.tolerance}
            />
            <Results
              key={"results-" + run.id}
              trace={run.trace}
              playback={playback}
            />
          </>
        )}
      </main>
      <dialog
        className="drawer"
        ref={menu}
        aria-label="Methods"
        onClick={(e) => {
          if (e.target === e.currentTarget) menu.current?.close();
        }}
      >
        <div>
          <div className="bar">
            <h2>
              <List />
              Methods
            </h2>
            <button aria-label="Close" onClick={() => menu.current?.close()}>
              <X />
            </button>
          </div>
          {Object.entries(methods).map(([slug, name]) => (
            <a
              key={slug}
              aria-current={slug === method ? "page" : undefined}
              href={"/methods/" + slug}
              onClick={(e) => {
                if (slug !== method) return;
                e.preventDefault();
                history.replaceState(null, "", "/methods/" + slug);
                menu.current?.close();
              }}
            >
              {name}
              {slug === method && <Check />}
            </a>
          ))}
        </div>
      </dialog>
      <dialog ref={guide} aria-label="Method guide">
        <div className="bar">
          <h2>
            <BookOpen />
            {title}
          </h2>
          <button aria-label="Close" onClick={() => guide.current?.close()}>
            <X />
          </button>
        </div>
        <article>
          <h3>Function syntax</h3>
          <p>
            Use x, pi, e, parentheses and + − * / ^. Write multiplication
            explicitly, as in <code>2*x</code>. Use a decimal point and radians.
          </p>
          <code>sin, cos, tan, sqrt, abs, exp, ln, log</code>
          <p>Both ln and log are natural logarithms.</p>
          {secant ? (
            <SecantGuide />
          ) : newton ? (
            <NewtonGuide />
          ) : (
            <>
              <h3>How the interval shrinks</h3>
              <p>
                Choose a continuous function on [a, b] with opposite signs at
                the endpoints. A jump or pole can look like a root. Check
                continuity yourself.
              </p>
              <code>x = (a + b) / 2</code>
              <p>
                Evaluate f(x) at the midpoint. Keep the half with opposite
                endpoint signs. If f(x) is zero, stop.
              </p>
              <h3>Reading the results</h3>
              <p>
                The error bound is the maximum distance from the midpoint to
                either endpoint. Stop when it falls to the tolerance or below.
                The residual f(x) measures how close the function value is to
                zero.
              </p>
              <p>
                The summary shows the final estimate. The equation and sign test
                explain the selected step. Convergence plots the error bound on
                a logarithmic scale against the tolerance. Zero has its own row
                outside the log scale.
              </p>
              <p>
                Select a table row or drag the slider to inspect an earlier
                step. Use <b>Follow interval</b> to zoom into the active
                bracket.
              </p>
            </>
          )}
          <h3>Keyboard controls</h3>
          <p>
            Focus the iteration slider. Use the arrow keys to step, Home or End
            to jump to the first or last point, and Space to play or pause.
          </p>
          <h3>Experiment branching</h3>
          <p>
            Choose a step, then select <b>Branch from step</b>. Keep the
            function and change the method or parameters. Run a branch to
            compare residuals from that step onward. The original calculation
            stays intact. Saved branches last until you edit or rerun the
            source, reset or leave this page.
          </p>
          <h3>Diagnosing a stopped run</h3>
          <p>
            Use <b>Inspect step</b> to jump to the stop. <b>Prepare retry</b>{" "}
            opens a separate branch for review. A cycle restarts from the first
            repeated point so both paths remain visible. Enter any missing
            values and select <b>Run branch</b> to compare. Suggestions are
            starting points and can fail.
          </p>
          <h3>Numerical debugger</h3>
          <p>
            Open Debugger to inspect the recorded steps. Click a circle in
            Iteration history to set a step breakpoint or enter a comparison
            such as <code>abs(fx) &gt; abs(prev.fx)</code>. The debugger pauses
            playback when a condition first becomes true. Continue advances from
            the current step. Next breakpoint skips directly to the next stop.
          </p>
          <p>
            {secant ? (
              <>
                Use step, x, fx, xprev, fprev, dx, next or tolerance. Here xprev
                and fprev are the first point of the current pair. dx is x −
                xprev.
              </>
            ) : newton ? (
              <>
                Use step, x, fx, dfx, dx, next or tolerance. Here dfx is the
                slope, dx is the change from the previous x and next is the
                accepted next estimate.
              </>
            ) : (
              <>
                Use step, a, b, x, fa, fb, fx, width, bound or tolerance. Here
                fa, fb and fx are the function values at a, b and x. Width is b
                − a. Bound is the recorded error bound or interval radius.
              </>
            )}{" "}
            Compare using <code>&lt; &lt;= == != &gt;= &gt;</code>. Closing the
            debugger suspends breakpoints. Reset clears them.
          </p>
        </article>
      </dialog>
    </>
  );
}
