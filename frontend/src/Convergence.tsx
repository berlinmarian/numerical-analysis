import { measure, type Calculation } from "./model";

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
  const zero = measure(steps[count - 1]) === 0;
  const metric =
    "dfx" in current
      ? "|f(x)|"
      : status === "Check continuity"
        ? "Interval radius"
        : "Error bound";
  const first = status === "Endpoint root" ? 0 : 1;
  const left = 55,
    right = width - 24,
    top = 53,
    bottom = height - 36;
  const logBottom = zero ? bottom - 29 : bottom;
  const logs = steps
    .filter((s) => measure(s) > 0)
    .map((s) => Math.log10(measure(s)));
  const target = Math.log10(tolerance);
  const low = Math.floor(Math.min(...logs, target));
  const high = Math.max(low + 1, Math.ceil(Math.max(...logs, target)));
  const stride = Math.max(
    1,
    Math.ceil((high - low) / Math.max(1, Math.floor((logBottom - top) / 36))),
  );
  const levels: number[] = [];
  for (let p = high; p >= low; p -= stride) levels.push(p);
  const x = (i: number) =>
    count === 1
      ? (left + right) / 2
      : left + (i * (right - left)) / (count - 1);
  const yLog = (log: number) =>
    top + ((high - log) / (high - low)) * (logBottom - top);
  const y = (value: number) => (value === 0 ? bottom : yLog(Math.log10(value)));
  const pixelsPerStep = (right - left) / Math.max(1, count - 1);
  const spacing =
    [1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => n * pixelsPerStep >= 34) ??
    count;
  const ticks = [0];
  for (let i = spacing; i < count - 1; i += spacing) {
    if ((count - 1 - i) * pixelsPerStep >= 25) ticks.push(i);
  }
  if (count > 1) ticks.push(count - 1);
  const points = logs.map((v, i) => x(i) + "," + yLog(v)).join(" ");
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
        {levels.map((p) => (
          <g key={p}>
            <path
              stroke="#dae4ec"
              d={"M" + left + " " + yLog(p) + "H" + right}
            />
            <text textAnchor="end" x={left - 8} y={yLog(p) + 4}>
              1e{p}
            </text>
          </g>
        ))}
        {zero && (
          <g>
            <path
              stroke="#aabcc9"
              d={"M" + left + " " + bottom + "H" + right}
            />
            <text textAnchor="end" x={left - 8} y={bottom + 4}>
              0
            </text>
          </g>
        )}
        {ticks.map((i) => (
          <g key={i}>
            <path stroke="#e4ebf0" d={"M" + x(i) + " " + top + "V" + bottom} />
            <text x={x(i)} y={bottom + 17} textAnchor="middle">
              {first + i}
            </text>
          </g>
        ))}
        <text x={left - 10} y={bottom + 17} textAnchor="end">
          Step
        </text>
        <path
          stroke="#435567"
          strokeWidth="1.5"
          strokeDasharray="6 4"
          d={"M" + left + " " + yLog(target) + "H" + right}
        />
        <polyline
          stroke="#008de1"
          strokeWidth="2.5"
          fill="none"
          points={points}
        />
        <path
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
