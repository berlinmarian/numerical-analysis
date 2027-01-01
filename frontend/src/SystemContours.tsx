import { useState, useEffect, useMemo } from "react";
import { Plus, Minus, Scan, Focus } from "lucide-react";
import { format, post } from "./model";
import type { Point, Result, SystemFields } from "./systemModel";

type Window2D = Pick<Result, "left" | "bottom" | "size">;
type Sample = Window2D & Pick<Result, "first" | "second">;
function centered(p: Point, size: number, follow: boolean) {
  return { left: p.x - size / 2, bottom: p.y - size / 2, size, follow };
}

export function Contours({
  data,
  steps,
  index,
  fields,
  hidden,
}: {
  hidden: boolean;
  data: Result;
  steps: Point[];
  index: number;
  fields: SystemFields;
}) {
  const p = steps[index];
  const [view, setView] = useState<(Window2D & { follow: boolean }) | null>(
    null,
  );
  const [sampled, setSampled] = useState<Sample>();
  const [error, setError] = useState("");
  const minimum =
    Math.max(1, Math.abs(p.x), Math.abs(p.y)) * 512 * Number.EPSILON;
  const maximum = 1e14;
  const clamp = (n: number) => Math.min(maximum, Math.max(minimum, n));
  // Incoming displacement keeps the previous iterate visible during follow.
  const autoSize = clamp(
    2.8 * (p.stepNorm ?? steps[1]?.stepNorm ?? data.size / 2.8),
  );
  const target = view?.follow ? centered(p, autoSize, true) : (view ?? data);
  const { f, g } = fields;
  const { left: tx, bottom: ty, size: span } = target;
  const original = target === data;
  const sample = original ? data : (sampled ?? data);
  const { left, bottom, size } = sample;
  const loading = left !== tx || bottom !== ty || size !== span;
  function zoom(factor: number) {
    setView(centered(p, clamp(span * factor), false));
  }
  useEffect(() => {
    setError("");
    if (original || hidden) return;
    const controller = new AbortController();
    const bounds = { left: tx, bottom: ty, size: span };
    const timer = setTimeout(() => {
      post<Pick<Result, "first" | "second">>(
        "systems/contours",
        { f, g, ...bounds },
        controller.signal,
      )
        .then((lines) => {
          if (!controller.signal.aborted) setSampled({ ...bounds, ...lines });
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setError("Sampling failed. Reset view to retry.");
        });
    }, 60);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [f, g, tx, ty, span, original, hidden]);
  const offset = Math.max(Math.abs(left), Math.abs(bottom)) > 100 * size;
  const tick = (start: number, i: number) =>
    format(offset ? ((i - 2) * size) / 4 : start + (i * size) / 4, 4);
  const x = (p: Point) => (320 * (p.x - left)) / size;
  const y = (p: Point) => 320 * (1 - (p.y - bottom) / size);
  const paths = useMemo(
    () =>
      [sample.first, sample.second].map((lines) =>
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
    [sample],
  );

  const outside = x(p) < 0 || x(p) > 320 || y(p) < 0 || y(p) > 320;
  return (
    <div className="system-chart">
      <div className="system-zoom">
        <button
          aria-label="Zoom in"
          title="Zoom in around current point"
          disabled={size <= minimum}
          onClick={() => zoom(0.5)}
        >
          <Plus />
        </button>
        <button
          aria-label="Zoom out"
          title="Zoom out"
          disabled={size >= maximum}
          onClick={() => zoom(2)}
        >
          <Minus />
        </button>
        <button
          aria-label="Reset view"
          title="Reset view"
          onClick={() => setView(null)}
        >
          <Scan />
        </button>
        <button
          aria-pressed={!!view?.follow}
          onClick={() =>
            setView(
              view?.follow
                ? { ...view, left, bottom, size, follow: false }
                : centered(p, autoSize, true),
            )
          }
        >
          <Focus />
          Follow point
        </button>
      </div>
      <div className="system-span" role="status">
        {error || (loading ? "Sampling…" : "Span " + format(size, 5))}
      </div>
      <svg
        role="img"
        aria-label="Zero contours and iteration path"
        viewBox="-78 -14 438 371"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path
              stroke="#d6e3ed"
              d={"M0 " + 80 * i + "h320M" + 80 * i + " 0v320"}
            />
            <text x={80 * i} y="340" textAnchor="middle">
              {tick(left, i)}
            </text>
            <text x="-6" y={324 - 80 * i} textAnchor="end">
              {tick(bottom, i)}
            </text>
          </g>
        ))}
        <text x="334" y="320">
          {offset ? "Δx" : "x"}
        </text>
        <text y="-4">{offset ? "Δy" : "y"}</text>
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
            className={view?.follow ? "" : "system-point"}
            cx={x(p)}
            cy={y(p)}
            r="5"
            fill="#ac4d0c"
            stroke="white"
            strokeWidth="1.5"
          />
        </svg>
      </svg>
      {offset && (
        <small>
          Offsets from ({left + size / 2}, {bottom + size / 2})
        </small>
      )}
      <div>
        <b>━ f = 0</b>　━ g = 0　<span>● Estimate</span>
      </div>
      {outside && !loading && (
        <small>Point outside plot. Use Follow point to recenter.</small>
      )}
    </div>
  );
}
