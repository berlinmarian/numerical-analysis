import { logScale, LogGrid } from "./LogGrid";
import { useState, useEffect, useMemo } from "react";
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  ChartSpline,
  Table2,
  Download,
} from "lucide-react";
import { Navigation, systemNames } from "./Navigation";
import { post, format } from "./model";
import "./systems.css";

type Point = {
  x: number;
  y: number;
  f: number;
  g: number;
  residual: number;
  stepNorm: number | null;
  matrix: number[] | null;
};
type Trace = { status: string; steps: Point[] };
type Result = {
  newton: Trace;
  broyden: Trace;
  left: number;
  bottom: number;
  size: number;
  first: number[][];
  second: number[][];
};
type Method = keyof typeof systemNames;
const defaults = {
  f: "x^2 + y^2 - 5",
  g: "exp(x) + y - 1",
  x0: "1",
  y0: "-1",
  tolerance: "1e-8",
  limit: "100",
  identity: false,
};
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
  useEffect(() => {
    const controller = new AbortController();
    setData(undefined);
    setError("");
    const params = { ...input };
    const numbers = Object.fromEntries(
      (["x0", "y0", "limit", "tolerance"] as const).map((k) => [
        k,
        Number(input[k].trim().replace(",", ".")),
      ]),
    );
    if (
      Object.values(numbers).some((n) => !Number.isFinite(n)) ||
      !Number.isInteger(numbers.limit)
    ) {
      setError("Use finite numbers and an integer iteration limit.");
      return;
    }
    post<Result>("systems", { ...params, ...numbers }, controller.signal)
      .then((r) => {
        if (!controller.signal.aborted) setData(r);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [input]);
  useEffect(() => {
    document.title = systemNames[selected] + " · Numerical Analysis";
  }, [selected]);
  const trace = selected === "broyden" ? data?.broyden : data?.newton;
  return (
    <>
      <Navigation method={selected} />
      <main className="systems">
        <div className="heading">
          <div>
            <div className="category">Nonlinear Systems</div>
            <h1>{systemNames[selected]}</h1>
          </div>
        </div>
        <div className="work">
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              setInput({ ...fields });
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
                  setFields(defaults);
                  setInput({ ...defaults });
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
          ) : trace && data ? (
            <Results
              key={selected + JSON.stringify(input)}
              data={data}
              trace={trace}
              selected={selected}
              choose={(m) => {
                choose(m);
                history.replaceState(null, "", "/methods/" + m);
              }}
            />
          ) : (
            <p>Calculating…</p>
          )}
        </div>
        {Object.keys(fields).some(
          (k) =>
            fields[k as keyof typeof fields] !== input[k as keyof typeof input],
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
  trace,
  selected,
  choose,
}: {
  data: Result;
  trace: Trace;
  selected: Method;
  choose: (m: Method) => void;
}) {
  const [index, setIndex] = useState(0);
  const [playing, play] = useState(false);
  const { steps } = trace;
  const last = steps.length - 1;
  const [compare, toggle] = useState(false);
  const p = steps[index];
  function select(i: number) {
    play(false);
    setIndex(i);
  }
  useEffect(() => {
    if (!playing) return;
    if (index === last) {
      play(false);
      return;
    }
    const timer = setTimeout(() => setIndex(index + 1), 750);
    return () => clearTimeout(timer);
  }, [playing, index, last]);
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
            {compare ? "Convergence" : "Zero contours"}
          </h2>
          <button className="examples" onClick={() => toggle(!compare)}>
            {compare ? "Zero contours" : "Convergence"}
          </button>
        </div>
        <div className="system-body">
          {compare ? (
            <Residuals data={data} current={p} index={index} />
          ) : (
            <Contours data={data} steps={steps} index={index} />
          )}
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
            onClick={() => {
              if (index === last) setIndex(0);
              play(!playing);
            }}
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
              <span>{run.status}</span>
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
          <table>
            <thead>
              <tr>
                {["k", "x", "y", "f", "g", "‖F‖₂", "‖Δx‖₂"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {steps.map((s, i) => (
                <tr
                  key={i}
                  aria-current={i === index}
                  onClick={() => select(i)}
                >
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

function Contours({
  data,
  steps,
  index,
}: {
  data: Result;
  steps: Point[];
  index: number;
}) {
  const { left, bottom, size } = data;
  const x = (p: Point) => (320 * (p.x - left)) / size;
  const y = (p: Point) => 320 * (1 - (p.y - bottom) / size);
  const paths = useMemo(
    () =>
      [data.first, data.second].map((lines) =>
        lines
          .map(
            ([a, b, c, d]) =>
              "M" +
              320 * a +
              " " +
              320 * (1 - b) +
              "L" +
              320 * c +
              " " +
              320 * (1 - d),
          )
          .join(""),
      ),
    [data],
  );
  const p = steps[index];
  const outside = x(p) < 0 || x(p) > 320 || y(p) < 0 || y(p) > 320;
  return (
    <div className="system-chart">
      <svg
        role="img"
        aria-label="Zero contours and iteration path"
        viewBox="-68 -14 420 371"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path
              stroke="#d6e3ed"
              d={"M0 " + 80 * i + "h320M" + 80 * i + " 0v320"}
            />
            <text x={80 * i} y="340" textAnchor="middle">
              {format(left + (i * size) / 4, 4)}
            </text>
            <text x="-6" y={324 - 80 * i} textAnchor="end">
              {format(bottom + (i * size) / 4, 4)}
            </text>
          </g>
        ))}
        <text x="334" y="320">
          x
        </text>
        <text y="-4">y</text>
        <svg width="320" height="320" overflow="hidden">
          {paths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={i ? "#162d40" : "#008de1"}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          ))}
          <polyline
            points={steps
              .slice(0, index + 1)
              .map((s) => x(s) + "," + y(s))
              .join(" ")}
            fill="none"
            stroke="#ac4d0c"
            strokeWidth="1.7"
            strokeDasharray="4 3"
          />
          {steps.slice(0, index).map((s, i) => (
            <circle
              key={i}
              cx={x(s)}
              cy={y(s)}
              r="3"
              stroke="#ac4d0c"
              fill="white"
            />
          ))}
          <circle
            className="system-point"
            cx={x(p)}
            cy={y(p)}
            r="5"
            fill="#ac4d0c"
            stroke="white"
            strokeWidth="1.5"
          />
        </svg>
      </svg>
      <div>
        <b>━ f = 0</b>　━ g = 0　<span>● Estimate</span>
      </div>
      {outside && <small>Point outside plot</small>}
    </div>
  );
}

function Residuals({
  data,
  current,
  index,
}: {
  data: Result;
  current: Point;
  index: number;
}) {
  const runs = [data.newton.steps, data.broyden.steps];
  const scale = logScale(
    400,
    320,
    Math.max(...runs.map((run) => run.length)),
    runs.flat().map((s) => s.residual),
  );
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
        {runs.map((run, i) => (
          <polyline
            key={i}
            points={run
              .map((s, k) => scale.x(k) + "," + scale.y(s.residual))
              .join(" ")}
            fill="none"
            stroke={i ? "#162d40" : "#008de1"}
            strokeDasharray={i ? "6 3" : undefined}
            strokeWidth="2"
          />
        ))}
        <circle
          className="system-point"
          cx={scale.x(index)}
          cy={scale.y(current.residual)}
          r="5"
          fill="#ac4d0c"
        />
      </svg>
      <b>━ Newton</b>　┅ Broyden
    </div>
  );
}
