import { Navigation, systemNames } from "./Navigation";
import { Systems } from "./Systems";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Bug,
  Circle,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Download,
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
  examplesByMethod,
  initial,
  format,
  measure,
  calculate,
  experimentInput,
  type ExperimentInput,
  methods,
  startsAtEndpoint,
  iterations,
  isSuccess,
  type Fields,
  type Calculation,
  type Method,
} from "./model";
import { Parameters } from "./Parameters";
import { Branches } from "./Branches";
import type { Branch } from "./branch";
import { BrentGuide, DampedGuide } from "./Hybrid";
import { historyData } from "./history";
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
  method,
  trace,
  playback,
}: {
  method: Method;
  trace: Calculation;
  playback: Playback;
}) {
  const { index, select, toggleStep, rules, stops } = playback;
  const debug = playback.open && trace.steps.length > 1;
  const { steps, status } = trace;
  const last = steps[steps.length - 1],
    endpoint = startsAtEndpoint(trace);
  const openMethod = "next" in last;
  const brent = method === "brent";
  const warning = !isSuccess(status);
  const uncertain = status === "Check continuity";
  const metric =
    "gx" in last
      ? "|g(x) − x|"
      : "retained" in last || openMethod
        ? "|f(x)|"
        : uncertain
          ? brent
            ? "Bracket width"
            : "Interval radius"
          : "Error bound";
  // Keep the displayed estimate inside the reported bracket, even after zooming to very small tolerances.
  const rounded = format(last.x, 10);
  const estimate =
    openMethod || Math.abs(Number(rounded) - last.x) > last.bound / 10
      ? String(last.x)
      : rounded;
  const { columns, rows, csv } = historyData(trace, metric);
  const finalMetric = measure(last);
  const lastChange =
    steps.length > 1 ? Math.abs(last.x - steps[steps.length - 2].x) : null;
  const summaryValue = openMethod
    ? lastChange
    : "retained" in last
      ? last.bound
      : last.fx;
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
          {(openMethod || brent || "retained" in last) && warning
            ? "Last x"
            : warning
              ? "Last midpoint"
              : "gx" in last
                ? "Fixed point"
                : "Root estimate"}
          <strong title={String(last.x)}>{estimate}</strong>
        </div>
        <div>
          {openMethod
            ? "Last |Δx|"
            : "retained" in last
              ? "Bracket width"
              : "f(x) at estimate"}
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
            download={method + ".csv"}
            href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
          >
            <Download />
            Export CSV
          </a>
        </div>
        <div className="scroll" ref={scroller}>
          <table
            className={[
              debug ? "debug-table" : "",
              columns.length > 5 ? "wide-history" : "",
            ].join(" ")}
          >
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
              {rows.map((row, i) => (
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
                  {row.map((v, j) => (
                    <td title={v === null ? undefined : String(v)} key={j}>
                      {v === null
                        ? "—"
                        : typeof v === "string"
                          ? v
                          : format(v, 10)}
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
  const system = (
    Object.keys(systemNames) as (keyof typeof systemNames)[]
  ).find((slug) => path === "/methods/" + slug);
  return system ? <Systems method={system} /> : <SingleEquation path={path} />;
}
function SingleEquation({ path }: { path: string }) {
  const method =
    (Object.keys(methods) as Method[]).find(
      (slug) => path === "/methods/" + slug,
    ) ?? "bisection";
  const fixed = method === "fixed-point";
  const regula = method === "regula-falsi";
  const damped = method === "damped-newton";
  const brent = method === "brent";
  const newton = method === "newton-raphson";
  const secant = method === "secant";
  const choices = examplesByMethod[method];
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
      <Navigation method={method} />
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
                <label htmlFor="fn">
                  {fixed ? "Iteration function g(x)" : "Function f(x)"}
                </label>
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
                <Preview
                  symbol={fixed ? "g" : "f"}
                  key={fields.function}
                  expression={fields.function}
                />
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
              key={"explanation-" + index}
              step={run.trace.steps[index]}
              status={run.trace.status}
              next={run.trace.steps[index + 1]}
              index={index}
              tolerance={run.input.parameters.tolerance}
            />
            <Results
              method={method}
              key={"results-" + run.id}
              trace={run.trace}
              playback={playback}
            />
          </>
        )}
      </main>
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
          {fixed ? (
            <>
              <h3>Iterate a map</h3>
              <p>
                Enter g(x) for x = g(x). Start at x₀ and set each new x to g(x).
                Follow the vertical line to the curve and the horizontal line to
                y = x. Use Follow point to inspect smaller steps.
              </p>
              <p>
                Stop when |g(x) − x| ≤ ε. Near a fixed point, |g′| below 1
                suggests attraction, above 1 repulsion. A slope of magnitude 1
                is inconclusive. The derivative is diagnostic only.
              </p>
              <p>
                Try (x + 2/x)/2 and 2/x from 2. Both maps fix √2, but the second
                repeats 2 and 1.
              </p>
            </>
          ) : regula ? (
            <>
              <h3>False position</h3>
              <p>
                Choose opposite signs on a continuous interval. Intersect the
                secant through the endpoints with the x-axis. Replace the
                endpoint whose sign matches f(x).
              </p>
              <p>
                The classical method keeps the true endpoint values. Try x^10 -
                1 on [0, 2] to see one endpoint stay in place as progress slows.
              </p>
              <p>
                Stop at an exact root, a retained width ≤ ε or |f(x)| ≤ ε. When
                both starting residuals already meet ε, use only width or an
                exact root. A small residual alone does not bound the error in
                x.
              </p>
            </>
          ) : brent ? (
            <BrentGuide />
          ) : damped ? (
            <DampedGuide />
          ) : secant ? (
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
            {fixed ? (
              "Use step, x, gx, dgx, fx, next or tolerance. Here fx = g(x) − x."
            ) : regula ? (
              "Use step, a, b, x, fa, fb, fx, width, bound, held or tolerance. Try held >= 5 to find a stationary endpoint."
            ) : brent ? (
              <>
                Use step, a, b, x, fa, fb, fx, width, bound, bisected, iqi or
                tolerance. Try bisected == 1 to inspect fallback steps.
              </>
            ) : damped ? (
              <>
                Use step, x, fx, dfx, dx, full, alpha, backtracks, next or
                tolerance. Try alpha &lt; 1 to find shortened updates.
              </>
            ) : secant ? (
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
