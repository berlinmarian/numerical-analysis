import { useEffect, useRef, useState } from "react";
import {
  ChartSpline,
  TrendingDown,
  Minus,
  Plus,
  Scan,
  Focus,
  ChevronLeft,
  ChevronRight,
  Square,
  SquareCheck,
  Play,
  Pause,
} from "lucide-react";
import { Convergence } from "./Convergence";
import { format, post, type Trace } from "./model";

// Index by the trace, so replaying or jumping to a step always restores its color.
const intervalColors = [
  "#0089da",
  "#c26700",
  "#008477",
  "#8053c5",
  "#cc426e",
  "#548424",
];
function stepColor(index: number) {
  return intervalColors[index % intervalColors.length];
}

function ticks(min: number, max: number, count: number) {
  const raw = (max - min) / count;
  const scale = 10 ** Math.floor(Math.log10(raw));
  const step = scale * ([1, 2, 2.5, 5, 10].find((n) => n >= raw / scale) ?? 10);
  const first = Math.ceil(min / step);
  return Array.from(
    { length: Math.max(0, Math.floor(max / step) - first + 1) },
    (_, i) => +(step * (first + i)).toPrecision(15),
  );
}

type Props = {
  trace: Trace;
  fn: string;
  tolerance: number;
  playing: boolean;
  setPlaying: (playing: boolean) => void;
  index: number;
  select: (i: number) => void;
};

export function Plot({
  trace,
  fn,
  index,
  select,
  tolerance,
  playing,
  setPlaying,
}: Props) {
  const { steps } = trace;
  const first = steps[0],
    step = steps[index];
  const span = first.b - first.a;
  const [zoom, setZoom] = useState(0);
  const [track, setTrack] = useState(false);
  const [showPrevious, setShowPrevious] = useState(false);
  const color = stepColor(index);
  const [convergence, setConvergence] = useState(false);
  const [hover, setHover] = useState<number>();
  const [size, setSize] = useState({ width: 640, height: 300 });
  const [samples, setSamples] = useState<(number | null)[]>([]);
  const [failed, setFailed] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);

  const base = Math.abs(first.x) <= span * 1.6 ? 0 : first.x;
  const center = track || zoom > 0 ? step.x : base;
  const radius = Math.max(
    (track ? step.b - step.a : 3 * span) * 2 ** -zoom,
    Math.max(1e-300, 1e-13 * Math.abs(center)),
  );
  const min = center - radius,
    max = center + radius;
  useEffect(() => {
    if (convergence) return;
    const cancel = new AbortController();
    setFailed(false);
    setHover(undefined);
    setSamples([]);
    post<(number | null)[]>("plot", { function: fn, min, max }, cancel.signal)
      .then(setSamples)
      .catch(() => {
        if (!cancel.signal.aborted) setFailed(true);
      });
    return () => cancel.abort();
  }, [fn, min, max, convergence]);

  useEffect(() => {
    if (!playing) return;
    if (index === steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => select(index + 1), 650);
    return () => clearTimeout(timer);
  }, [playing, index, steps.length, select]);

  function move(i: number) {
    setPlaying(false);
    select(i);
  }
  const { width: w, height: h } = size;
  const magnitudes = samples
    .flatMap((v) => (v === null ? [] : [Math.abs(v)]))
    .sort((a, b) => a - b);
  const peak = magnitudes[Math.floor(magnitudes.length * 0.78)] || 1;
  const extent = Math.min(
    1e300,
    Math.max(
      1e-300,
      peak * 1.47,
      Math.abs(track || zoom > 0 ? step.fx : first.fx) * 1.25,
    ),
  );
  const X = (x: number) => w * ((x - min) / (max - min));
  const Y = (y: number) => h * Math.max(-2, Math.min(3, 0.5 - y / extent / 2));
  const axisY = Math.max(0, Math.min(w, X(0)));
  let path = "",
    prev: number | undefined;
  samples.forEach((y, i) => {
    if (y === null) {
      prev = undefined;
      return;
    }
    const pixel = Y(y);
    path +=
      (prev === undefined || Math.abs(pixel - prev) > h * 1.5 ? "M" : "L") +
      ((i * w) / 1000).toFixed(2) +
      " " +
      pixel.toFixed(2);
    prev = pixel;
  });
  const precise = Math.abs(center) > radius * 100;
  // Label local offsets when absolute coordinates would round to identical ticks.
  const offset = precise && radius < Math.abs(center) * 1e-6 ? center : 0;
  const xTicks = ticks(min - offset, max - offset, w / (precise ? 125 : 65));
  const label = (v: number) =>
    offset ? format(v, 4) : precise ? String(v) : format(v, 6);
  const yTicks = ticks(-extent, extent, h / 39);
  const x = X(step.x),
    y = Y(step.fx);
  const single = steps.length === 1;
  const hovered = hover === undefined ? null : samples[hover];
  const endpoint = trace.status === "Endpoint root";
  return (
    <section className="panel plot">
      <div className="bar plot-bar">
        <div className="switch" role="group" aria-label="Graph view">
          <button
            aria-pressed={!convergence}
            onClick={() => setConvergence(false)}
          >
            <ChartSpline />
            Function plot
          </button>
          <button
            aria-pressed={convergence}
            onClick={() => setConvergence(true)}
          >
            <TrendingDown />
            Convergence
          </button>
        </div>
        {convergence ? (
          <span className="readout">{format(step.bound)}</span>
        ) : (
          <div className="tools">
            <button
              aria-label="Zoom out"
              title="Zoom out"
              disabled={zoom <= -5}
              onClick={() => setZoom(zoom - 1)}
            >
              <Minus />
            </button>
            <button
              aria-label="Zoom in"
              title="Zoom in"
              disabled={zoom >= 8}
              onClick={() => setZoom(zoom + 1)}
            >
              <Plus />
            </button>
            <button
              aria-label="Follow interval"
              aria-pressed={track}
              title="Follow interval"
              onClick={() => {
                setTrack(!track);
                setZoom(0);
              }}
            >
              <Focus />
            </button>
            <button
              aria-label="Reset view"
              title="Reset view"
              onClick={() => {
                setTrack(false);
                setZoom(0);
              }}
            >
              <Scan />
            </button>
          </div>
        )}
      </div>
      <div className="graph" ref={container}>
        {convergence ? (
          <Convergence
            trace={trace}
            index={index}
            tolerance={tolerance}
            width={w}
            height={h}
            select={move}
          />
        ) : (
          <>
            <svg
              width="100%"
              height="100%"
              role="img"
              aria-label={fn + " on [" + step.a + ", " + step.b + "]"}
              onPointerMove={(e) =>
                setHover(
                  Math.min(
                    1000,
                    Math.max(
                      0,
                      Math.round(
                        (1000 *
                          (e.clientX -
                            e.currentTarget.getBoundingClientRect().left)) /
                          w,
                      ),
                    ),
                  ),
                )
              }
              onPointerLeave={() => setHover(undefined)}
            >
              <g stroke="#e4ebf0" strokeWidth="1">
                {xTicks.map((v, i) => (
                  <path key={i} d={`M${X(v + offset)} 0V${h}`} />
                ))}
                {yTicks.map((v, i) => (
                  <path key={i} d={`M0 ${Y(v)}H${w}`} />
                ))}
              </g>
              <rect
                x={X(step.a)}
                y="0"
                width={Math.max(1, X(step.b) - X(step.a))}
                height={h}
                fill={color}
                opacity=".17"
              />
              <path stroke="#637989" d={`M0 ${h / 2}H${w} M${axisY} 0V${h}`} />
              {xTicks.map(
                (v, i) =>
                  X(v + offset) > (precise ? 60 : 15) &&
                  X(v + offset) < w - (precise ? 60 : 20) && (
                    <text
                      x={X(v + offset) - (v === 0 ? 10 : 0)}
                      y={h / 2 + 17}
                      textAnchor="middle"
                      key={i}
                    >
                      {label(v)}
                    </text>
                  ),
              )}
              {yTicks.map(
                (v, i) =>
                  v !== 0 &&
                  Y(v) > 13 &&
                  Y(v) < h - 5 && (
                    <text
                      textAnchor={axisY < 55 ? "start" : "end"}
                      x={axisY + (axisY < 55 ? 8 : -8)}
                      y={Y(v) + 4}
                      key={i}
                    >
                      {format(v, 4)}
                    </text>
                  ),
              )}
              <text x={w - 14} y={h / 2 - 8} className="axis">
                {offset ? "Δx" : "x"}
              </text>
              {axisY < w - 24 && (
                <text x={axisY + 8} y={16} className="axis">
                  y
                </text>
              )}
              {[step.a, step.b].map((v, i) => (
                <g key={i}>
                  <path
                    d={`M${X(v)} 0V${h}`}
                    stroke={color}
                    strokeDasharray="5 4"
                    strokeWidth="1.4"
                  />
                  {X(step.b) - X(step.a) > 36 && (
                    <text
                      textAnchor="middle"
                      className="bound"
                      style={{ fill: color }}
                      x={X(v) + (i ? -11 : 11)}
                      y="19"
                    >
                      {i ? "b" : "a"}
                    </text>
                  )}
                </g>
              ))}
              <path
                stroke="#008de1"
                strokeWidth="2.8"
                fill="none"
                strokeLinejoin="round"
                d={path}
              />
              <path
                stroke="#121d25"
                strokeDasharray="3 3"
                d={`M${x} ${h / 2}V${y}`}
              />
              {hover != null && hovered != null && (
                <g>
                  <path
                    stroke="#617482"
                    strokeDasharray="2 3"
                    d={`M${(hover * w) / 1000} 0V${h}`}
                  />
                  <circle
                    cx={(hover * w) / 1000}
                    cy={Y(hovered)}
                    r="4"
                    fill="#008de1"
                  />
                </g>
              )}
              {showPrevious &&
                steps.slice(0, index).map((previous, i) => {
                  if (
                    previous.x < min ||
                    previous.x > max ||
                    Math.abs(previous.fx) > extent
                  )
                    return null;
                  return (
                    <circle
                      key={i}
                      cx={X(previous.x)}
                      cy={Y(previous.fx)}
                      r="4"
                      fill="none"
                      stroke={stepColor(i)}
                      strokeWidth="2"
                    >
                      <title>
                        Step {i + 1} · ({previous.x}, {previous.fx})
                      </title>
                    </circle>
                  );
                })}
              <circle cx={x} cy={y} r="7.5" fill={color} />
              <circle
                cx={x}
                cy={y}
                r="5.5"
                fill="#111b24"
                stroke="white"
                strokeWidth="2"
              />
            </svg>
            {failed ? (
              <span className="tip">Plot unavailable</span>
            ) : hover != null && hovered != null ? (
              <span className="tip">
                x{" "}
                {precise
                  ? String(min + (hover / 1000) * (max - min))
                  : label(min + (hover / 1000) * (max - min))}
                　f(x) {format(hovered, 6)}
              </span>
            ) : offset ? (
              <span className="tip">Δx from {offset}</span>
            ) : (
              <div className="legend">
                <span>f(x)</span>
                <span className="interval-key">
                  <i aria-hidden="true" style={{ color }} />
                  Interval
                </span>
                <span>{endpoint ? "Root" : "Midpoint"}</span>
              </div>
            )}
          </>
        )}
      </div>
      <div className="transport">
        <button
          aria-label="Previous iteration"
          disabled={!index}
          onClick={() => move(index - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label={playing ? "Pause" : "Play iterations"}
          disabled={single}
          onClick={() => {
            if (index === steps.length - 1) select(0);
            setPlaying(!playing);
          }}
        >
          {playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </button>
        <button
          aria-label="Next iteration"
          disabled={index === steps.length - 1}
          onClick={() => move(index + 1)}
        >
          <ChevronRight />
        </button>
        <input
          aria-label="Iteration"
          type="range"
          min={1}
          max={steps.length}
          disabled={single}
          value={index + 1}
          onChange={(e) => move(+e.target.value - 1)}
        />
        <span>
          {endpoint ? (
            "Endpoint"
          ) : (
            <>
              Step <b>{index + 1}</b> / {steps.length}
            </>
          )}
        </span>
        {!convergence && !single && (
          <button
            className="previous-points"
            aria-pressed={showPrevious}
            onClick={() => setShowPrevious(!showPrevious)}
          >
            {showPrevious ? <SquareCheck /> : <Square />}
            Show previous points
          </button>
        )}
      </div>
    </section>
  );
}
