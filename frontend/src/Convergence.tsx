import { logScale, LogGrid } from "./LogGrid";
import { startsAtEndpoint, measure, type Calculation } from "./model";

type Props = {
  trace: Calculation;
  index: number;
  tolerance: number;
  width: number;
  height: number;
  select: (index: number) => void;
};

export function Convergence({
  trace,
  index,
  tolerance,
  width,
  height,
  select,
}: Props) {
  const { steps, status } = trace;
  const count = steps.length;
  const current = steps[index];
  const metric =
    "gx" in current
      ? "|g(x) − x|"
      : "retained" in current || "next" in current
        ? "|f(x)|"
        : status === "Check continuity"
          ? "kind" in current
            ? "Bracket width"
            : "Interval radius"
          : "Error bound";
  const first = startsAtEndpoint(trace) ? 0 : 1;
  const values = steps.map(measure);
  const scale = logScale(width, height, count, values, tolerance);
  const { left, right, x, y, top, bottom } = scale;
  const points = values
    .flatMap((v, i) => (v > 0 ? [x(i) + "," + y(v)] : []))
    .join(" ");
  return (
    <>
      <div className="chart-key">
        <span>{metric} · log₁₀</span>
        <span>ε = {String(tolerance)}</span>
      </div>
      <svg
        role="img"
        aria-label={
          metric +
          " by iteration, step " +
          (first + index) +
          ": " +
          measure(current) +
          ", tolerance " +
          tolerance
        }
        width="100%"
        height="100%"
        onClick={(e) => {
          const relative =
            (e.clientX - e.currentTarget.getBoundingClientRect().left - left) /
            (right - left);
          select(Math.round(Math.max(0, Math.min(1, relative)) * (count - 1)));
        }}
      >
        <LogGrid scale={scale} first={first} label="Step" />
        <path
          stroke="#435567"
          strokeWidth="1.5"
          strokeDasharray="6 4"
          d={"M" + left + " " + y(tolerance) + "H" + right}
        />
        <polyline
          stroke="#008de1"
          strokeWidth="2.5"
          fill="none"
          points={points}
        />
        <path
          className="projection"
          stroke="#172a39"
          strokeDasharray="3 3"
          d={"M" + x(index) + " " + (top - 6) + "V" + bottom}
        />
        {steps.map((s, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(measure(s))}
            r={count > 55 ? 1.5 : 3.5}
            fill="#008de1"
          >
            <title>
              Step {first + i} · {measure(s)}
            </title>
          </circle>
        ))}
        <circle
          className="active-point"
          cx={x(index)}
          cy={y(measure(current))}
          r="6"
          fill="#111b24"
          stroke="white"
          strokeWidth="2"
        />
      </svg>
    </>
  );
}
