import { useEffect, useRef, useState } from "react";
import { format, methods, iterations, type Calculation } from "./model";
import { stepNumber, type Branch } from "./branch";
import { LogGrid, logScale } from "./LogGrid";

function summary(run: Branch, start: number) {
  const { fields, method, trace } = run;
  const last = trace.steps[trace.steps.length - 1];
  return {
    Method: methods[method],
    Start:
      method === "bisection" || method === "brent" || method === "regula-falsi"
        ? "[" + fields.a + ", " + fields.b + "]"
        : method === "secant"
          ? "(" + fields.x0 + ", " + fields.x1 + ")"
          : "x₀ = " +
            fields.x0 +
            (method === "damped-newton" ? ", α₀ = " + fields.damping : ""),
    Tolerance: fields.tolerance,
    "Max iterations": fields.limit,
    "Stop reason": trace.status,
    "Total iterations": iterations(trace),
    "Function evaluations": trace.evaluations ?? "—",
    "Steps after fork": trace.steps.length - start - 1,
    "Final x": format(last.x, 11),
    "Final |f(x)|": format(Math.abs(last.fx), 10),
  };
}

function residuals(trace: Calculation, from: number) {
  return trace.steps.slice(from).map((s) => Math.abs(s.fx));
}

export function Comparison({
  source,
  branch,
}: {
  source: Branch;
  branch: Branch;
}) {
  const [offset, setOffset] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const original = summary(source, source.from),
    alternative = summary(branch, 0);
  const series = [
    {
      name: "Source",
      run: source,
      start: source.from,
      values: residuals(source.trace, source.from),
      color: "#007cc5",
    },
    {
      name: "Branch",
      run: branch,
      start: 0,
      values: residuals(branch.trace, 0),
      color: "#172a39",
    },
  ];
  const count = Math.max(...series.map((s) => s.values.length));
  const scale = logScale(
    width,
    260,
    count,
    series.flatMap((s) => s.values),
  );
  const { x, y, left, right, top, bottom } = scale;
  return (
    <section className="comparison" aria-label="Experiment comparison">
      <div>
        <h3>Run comparison</h3>
        <dl>
          <div>
            <dt></dt>
            <dd>Source</dd>
            <dd>Branch</dd>
          </div>
          {(Object.keys(original) as (keyof typeof original)[]).map((label) => (
            <div
              key={label}
              className={
                label === "Start" &&
                Math.max(original.Start.length, alternative.Start.length) > 14
                  ? "long-start"
                  : undefined
              }
            >
              <dt>{label}</dt>
              <dd
                title={
                  label === "Final x"
                    ? String(source.trace.steps.at(-1)?.x)
                    : undefined
                }
              >
                {original[label]}
              </dd>
              <dd
                title={
                  label === "Final x"
                    ? String(branch.trace.steps.at(-1)?.x)
                    : undefined
                }
                className={
                  alternative[label] !== original[label] ? "changed" : undefined
                }
              >
                {alternative[label]}
              </dd>
            </div>
          ))}
        </dl>
        <p>
          Totals cover each full run. Bracket methods count trial points. Open
          methods count accepted updates. Evaluations include starting values
          and failed calls. A Newton value and its derivative use one combined
          call.
        </p>
      </div>
      <div>
        <h3>Residual comparison · |f(x)|</h3>
        <div className="graph" ref={ref}>
          <div className="chart-key">
            <span>Source</span>
            <span>Branch</span>log₁₀
          </div>
          <svg
            width="100%"
            height="260"
            role="img"
            aria-label="Source and branch residuals by step offset"
            onClick={(e) => {
              const fraction =
                (e.clientX -
                  e.currentTarget.getBoundingClientRect().left -
                  left) /
                (right - left);
              setOffset(
                Math.round(Math.max(0, Math.min(1, fraction)) * (count - 1)),
              );
            }}
          >
            <LogGrid scale={scale} first={0} label="Offset" />
            <path
              stroke="#617482"
              strokeDasharray="3 3"
              d={`M${x(offset)} ${top - 6}V${bottom}`}
            />
            {series.map(({ values, name, color, run, start }, j) => (
              <g key={name}>
                <polyline
                  fill="none"
                  stroke={color}
                  strokeWidth={j ? 2 : 2.5}
                  strokeDasharray={j ? "6 4" : undefined}
                  points={values
                    .flatMap((v, i) => (v > 0 ? [x(i) + "," + y(v)] : []))
                    .join(" ")}
                />
                {values.map((v, i) => (
                  <circle
                    key={i}
                    cx={x(i)}
                    cy={y(v)}
                    stroke={color}
                    fill={j ? "white" : color}
                    strokeWidth={j ? 2 : 1}
                    r={
                      (offset === i ? 5 : count > 55 ? 1 : 2.5) + (j ? 1.5 : 0)
                    }
                    fillOpacity={j ? 0.4 : 1}
                  >
                    <title>
                      {name} · Step {stepNumber(run.trace, start + i)} · |f(x)|
                      = {v}
                    </title>
                  </circle>
                ))}
              </g>
            ))}
          </svg>
        </div>
        <label className="offset">
          Offset {offset}
          <input
            aria-label="Comparison offset"
            type="range"
            min={0}
            max={count - 1}
            value={offset}
            disabled={count === 1}
            onChange={(e) => setOffset(+e.target.value)}
          />
        </label>
        <div className="comparison-values">
          {series.map(({ name, values, start, run }) => (
            <span key={name}>
              {name} ·{" "}
              {offset < values.length ? (
                <>
                  Step {stepNumber(run.trace, start + offset)}
                  <br />
                  <code title={String(run.trace.steps[start + offset].x)}>
                    x = {format(run.trace.steps[start + offset].x, 10)}
                  </code>
                  <br />
                  <code title={String(values[offset])}>
                    |f(x)| = {format(values[offset], 10)}
                  </code>
                </>
              ) : (
                "Finished"
              )}
            </span>
          ))}
        </div>
        <p>
          Offset 0 aligns source step {stepNumber(source.trace, source.from)}{" "}
          with the first branch point. Both lines show |f(x)|. For Fixed-Point
          Iteration, f(x) = g(x) − x. A small residual does not guarantee a
          small error in x.
        </p>
      </div>
    </section>
  );
}

export function RunOverview({
  source,
  saved,
  active,
}: {
  source: Branch;
  saved: Branch[];
  active?: number;
}) {
  return (
    <section className="overview" aria-label="All runs">
      <h3>All runs</h3>
      <div className="scroll" tabIndex={0}>
        <table aria-label="All runs for this function">
          <thead>
            <tr>
              <th>Run</th>
              <th>Method</th>
              <th>Start</th>
              <th>Tolerance</th>
              <th>Stop reason</th>
              <th>Iterations</th>
              <th>Evaluations</th>
              <th>Final x</th>
              <th>Final |f(x)|</th>
            </tr>
          </thead>
          <tbody>
            {[source, ...saved].map((run, i) => {
              const row = summary(run, 0);
              const last = run.trace.steps.at(-1)!;
              return (
                <tr key={i} aria-current={i - 1 === active}>
                  <td>{i === 0 ? "Source" : "#" + i}</td>
                  <td>{row.Method}</td>
                  <td data-label="Start">{row.Start}</td>
                  <td data-label="Tolerance">{row.Tolerance}</td>
                  <td data-label="Stop reason">{row["Stop reason"]}</td>
                  <td data-label="Iterations">{row["Total iterations"]}</td>
                  <td data-label="Evaluations">
                    {row["Function evaluations"]}
                  </td>
                  <td data-label="Final x" title={String(last.x)}>
                    {row["Final x"]}
                  </td>
                  <td
                    data-label="Final |f(x)|"
                    title={String(Math.abs(last.fx))}
                  >
                    {row["Final |f(x)|"]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
