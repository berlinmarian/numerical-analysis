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
import {
  startsAtEndpoint,
  format,
  post,
  measure,
  type Calculation,
} from "./model";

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

// Clip to the viewport in pixel space so steep lines keep their slope.
function linePath(
  x: number,
  y: number,
  w: number,
  h: number,
  slope: number,
  radius: number,
  extent: number,
) {
  const m = -((slope * radius) / extent) * (h / w);
  if (!Number.isFinite(m)) return `M${x} 0V${h}`;
  if (!m) return `M0 ${y}H${w}`;
  const start = Math.max(0, x + (m > 0 ? -y : h - y) / m);
  const end = Math.min(w, x + (m > 0 ? h - y : -y) / m);
  return `M${start} ${y + (start - x) * m}L${end} ${y + (end - x) * m}`;
}

type Props = {
  trace: Calculation;
  fn: string;
  tolerance: number;
  playing: boolean;
  togglePlay: () => void;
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
  togglePlay,
}: Props) {
  const { steps } = trace;
  const first = steps[0],
    step = steps[index];
  const newton = "dfx" in step;
  const interpolating = "kind" in step;
  const fixed = "gx" in step;
  const damped = "alpha" in step;
  const secant = "previousX" in step;
  const slope = newton
    ? step.dfx
    : secant && step.previousX !== null && step.previousFx !== null
      ? (step.fx - step.previousFx) / (step.x - step.previousX)
      : null;
  const followLabel = fixed
    ? "Follow point"
    : secant
      ? "Follow secant"
      : newton
        ? "Follow tangent"
        : "Follow interval";
  const [zoom, setZoom] = useState(0);
  const [track, setTrack] = useState(false);
  const [showPrevious, setShowPrevious] = useState(false);
  const color = stepColor(index);
  const lineColor = color === intervalColors[0] ? "#00547e" : color;
  const [convergence, setConvergence] = useState(false);
  const [hover, setHover] = useState<number>();
  const [size, setSize] = useState({ width: 640, height: 300 });
  const [curve, setCurve] = useState<{
    min: number;
    max: number;
    samples: (number | null)[];
  }>();
  const samples = curve?.samples ?? [];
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

  const focus = track || zoom > 0;
  let center: number, scale: number;
  if ("a" in first && "a" in step) {
    const span = first.b - first.a;
    const base = Math.abs(first.x) <= span * 1.6 ? 0 : first.x;
    center =
      interpolating && track
        ? (step.a + step.b) / 2
        : focus
          ? step.x
          : interpolating
            ? (first.a + first.b) / 2
            : base;
    scale = track ? step.b - step.a : interpolating ? span : 3 * span;
  } else {
    const points = steps.map((s) => s.x);
    if ("previousX" in first && first.previousX !== null)
      points.push(first.previousX);
    // Include the full Newton proposal unless it would dwarf the accepted path.
    if (
      "full" in first &&
      first.full !== null &&
      Math.abs(first.full) <= 1e12 &&
      Math.abs(first.full - first.x) <=
        4 * (Math.max(...points) - Math.min(...points))
    ) {
      points.push(first.full);
    }
    const left = Math.min(...points),
      right = Math.max(...points);
    const next = "next" in step ? step.next : null;
    const other = next ?? steps[index - 1]?.x ?? step.x;
    const pair = secant ? (step.previousX ?? step.x) : step.x;
    const full =
      damped && step.full !== null && Math.abs(step.full) <= 1e12
        ? step.full
        : step.x;
    const low = Math.min(step.x, other, pair, full);
    const high = Math.max(step.x, other, pair, full);
    const width = right - left || Math.max(1, Math.abs(step.x) * 0.5);
    center = track ? (low + high) / 2 : focus ? step.x : (left + right) / 2;
    scale = track ? high - low || width : width * (damped ? 0.7 : 1.35);
  }
  const radius = Math.max(scale * 2 ** -zoom, 1e-300, 1e-13 * Math.abs(center));
  const min = center - radius,
    max = center + radius;
  useEffect(() => {
    if (convergence) return;
    const cancel = new AbortController();
    setFailed(false);
    setHover(undefined);

    post<(number | null)[]>("plot", { function: fn, min, max }, cancel.signal)
      .then((samples) => {
        if (!cancel.signal.aborted) setCurve({ min, max, samples });
      })
      .catch(() => {
        if (!cancel.signal.aborted) setFailed(true);
      });
    return () => cancel.abort();
  }, [fn, min, max, convergence]);

  const { width: w, height: h } = size;
  // Reproject only overlapping samples while a follow/zoom request is in flight.
  const loaded = curve?.min === min && curve.max === max;
  const sampleX = (i: number) =>
    curve ? curve.min + (i / 1000) * (curve.max - curve.min) : min;
  const magnitudes = samples
    .filter((_, i) => loaded || (sampleX(i) >= min && sampleX(i) <= max))
    .flatMap((v) => (v === null ? [] : [Math.abs(v)]))
    .sort((a, b) => a - b);
  const peak = magnitudes[Math.floor(magnitudes.length * 0.78)] || 1;
  const extent = fixed
    ? radius
    : Math.min(
        1e300,
        Math.max(
          1e-300,
          peak * 1.47,
          Math.abs(focus || "next" in step ? step.fx : first.fx) * 1.25,
          interpolating
            ? Math.max(Math.abs(step.fa), Math.abs(step.fb)) * 1.3
            : 0,
          secant ? Math.abs(step.previousFx ?? 0) * 1.25 : 0,
        ),
      );
  const X = (x: number) => w * ((x - min) / (max - min));
  const Y = (y: number) =>
    h *
    Math.max(-2, Math.min(3, 0.5 - (y - (fixed ? center : 0)) / extent / 2));
  const axisX = Math.max(0, Math.min(h, Y(0)));
  const axisY = Math.max(0, Math.min(w, X(0)));
  const underLegend = axisY < (secant || damped ? 310 : 215);
  let path = "",
    prev: number | undefined;
  samples.forEach((y, i) => {
    if (y === null || (!loaded && (sampleX(i) < min || sampleX(i) > max))) {
      prev = undefined;
      return;
    }
    const pixel = Y(y);
    path +=
      (prev === undefined || Math.abs(pixel - prev) > h * 1.5 ? "M" : "L") +
      (loaded ? (i * w) / 1000 : X(sampleX(i))).toFixed(2) +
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
  const yTicks = fixed
    ? ticks(min - offset, max - offset, h / 39).map((v) => v + offset)
    : ticks(-extent, extent, h / 39);
  const x = X(step.x),
    y = Y(fixed ? step.gx : step.fx);
  const single = steps.length === 1;
  const past = showPrevious
    ? steps.slice(0, index).map((point, i) => ({
        x: point.x,
        fx: "gx" in point ? point.gx : point.fx,
        i,
      }))
    : [];
  if (
    secant &&
    showPrevious &&
    index &&
    "previousX" in first &&
    first.previousX !== null &&
    first.previousFx !== null
  ) {
    past.unshift({ x: first.previousX, fx: first.previousFx, i: -1 });
  }
  const hovered = !loaded || hover === undefined ? null : samples[hover];

  // IQI is quadratic in y. Its two endpoints and known x-intercept determine
  // the control point of a quadratic Bézier with a linear y coordinate.
  let interpolant: string | undefined;
  if (
    interpolating &&
    (step.kind === "IQI" ||
      step.kind === "Secant" ||
      ("retained" in step && !startsAtEndpoint(trace)))
  ) {
    const start = `M${X(step.a)} ${Y(step.fa)}`;
    const end = `${X(step.b)} ${Y(step.fb)}`;
    if (step.kind !== "IQI") interpolant = start + "L" + end;
    else {
      const t = step.fa / (step.fa - step.fb);
      const control =
        (x - (1 - t) ** 2 * X(step.a) - t ** 2 * X(step.b)) / (2 * t * (1 - t));
      if (Number.isFinite(control))
        interpolant =
          start + `Q${control} ${(Y(step.fa) + Y(step.fb)) / 2} ` + end;
    }
  }
  const endpoint = startsAtEndpoint(trace);
  return (
    <section className="panel plot">
      <div className="bar plot-bar">
        <div className="switch" role="group" aria-label="Graph view">
          <button
            aria-pressed={!convergence}
            onClick={() => setConvergence(false)}
          >
            <ChartSpline />
            {fixed ? "Cobweb plot" : "Function plot"}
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
          <span className="readout">{format(measure(step))}</span>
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
              aria-label={followLabel}
              aria-pressed={track}
              title={followLabel}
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
            select={select}
          />
        ) : (
          <>
            <svg
              width="100%"
              height="100%"
              role="img"
              aria-label={
                fixed
                  ? "Cobweb plot of g(x) = " + fn + ", x = " + step.x
                  : interpolating
                    ? fn + ", " + step.kind + " at x = " + step.x
                    : damped
                      ? fn +
                        ", damped Newton at x = " +
                        step.x +
                        (step.alpha !== null
                          ? ", alpha " + step.alpha + ", next x = " + step.next
                          : "")
                      : secant
                        ? fn +
                          (step.previousX === null
                            ? " at x = " + step.x
                            : ", secant through x = " +
                              step.previousX +
                              " and x = " +
                              step.x) +
                          (step.next !== null ? ", next x = " + step.next : "")
                        : newton
                          ? fn +
                            " at x = " +
                            step.x +
                            ", slope " +
                            (step.dfx ?? "undefined") +
                            (step.next !== null
                              ? ", next x = " + step.next
                              : "")
                          : fn + " on [" + step.a + ", " + step.b + "]"
              }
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
              {"a" in step && (
                <rect
                  className="active-bracket"
                  x={X(step.a)}
                  y="0"
                  width={Math.max(1, X(step.b) - X(step.a))}
                  height={h}
                  fill={color}
                  opacity=".17"
                />
              )}
              <path stroke="#637989" d={`M0 ${axisX}H${w} M${axisY} 0V${h}`} />
              {xTicks.map(
                (v, i) =>
                  X(v + offset) > (precise ? 60 : fixed ? 48 : 15) &&
                  X(v + offset) < w - (precise ? 60 : fixed ? 36 : 20) && (
                    <text
                      x={X(v + offset) - (v === 0 ? 10 : 0)}
                      y={Math.min(h - 5, Math.max(18, axisX + 17))}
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
                  Y(v) > (underLegend ? 45 : 13) &&
                  Y(v) < h - (fixed ? 18 : 5) && (
                    <text
                      textAnchor={axisY < 55 ? "start" : "end"}
                      x={axisY + (axisY < 55 ? 8 : -8)}
                      y={Y(v) + 4}
                      key={i}
                    >
                      {format(fixed ? v - offset : v, 4)}
                    </text>
                  ),
              )}
              <text x={w - 14} y={Math.max(15, axisX - 8)} className="axis">
                {offset ? "Δx" : "x"}
              </text>
              {axisY < w - 24 && !underLegend && (
                <text x={axisY + 8} y={16} className="axis">
                  {fixed && offset ? "Δy" : "y"}
                </text>
              )}
              {"a" in step &&
                [step.a, step.b].map((v, i) => (
                  <g
                    key={i}
                    className="bracket-edge"
                    style={{ transform: `translateX(${X(v)}px)` }}
                  >
                    <path
                      d={`M0 0V${h}`}
                      stroke={color}
                      strokeDasharray="5 4"
                      strokeWidth="1.4"
                    />
                    {X(step.b) - X(step.a) > 36 && (
                      <text
                        textAnchor="middle"
                        className="bound"
                        style={{ fill: color }}
                        x={i ? -11 : 11}
                        y={interpolating ? h - 12 : 19}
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
              {fixed && (
                <g className="cobweb" fill="none">
                  <path
                    d={`M0 ${h}L${w} 0`}
                    stroke="#344e60"
                    strokeWidth="1.6"
                    strokeDasharray="6 4"
                  />
                  {steps.slice(0, index + 1).map((s, i) => {
                    if (!("gx" in s)) return null;
                    const end = Math.max(-w, Math.min(2 * w, X(s.gx)));
                    const start = X(s.x);
                    if ((start < 0 && end < 0) || (start > w && end > w))
                      return null;
                    return (
                      <path
                        key={i}
                        d={`M${Math.max(-w, Math.min(2 * w, start))} ${Y(s.x)}V${Y(s.gx)}H${end}`}
                        stroke={i === index ? "#ae4a08" : "#436984"}
                        strokeWidth={i === index ? 2.6 : 1.4}
                        opacity={i === index ? 1 : 0.55}
                      />
                    );
                  })}
                  {step.next !== null && (
                    <circle
                      cx={X(step.next)}
                      cy={Y(step.next)}
                      r={4.5}
                      stroke="#ae4a08"
                      strokeWidth={2}
                      fill="white"
                    >
                      <title>Next x = {step.next}</title>
                    </circle>
                  )}
                </g>
              )}
              {interpolant && (
                <g
                  className="construction"
                  key={"interpolation-" + index}
                  stroke={lineColor}
                  strokeWidth={2}
                  fill="white"
                >
                  <path d={interpolant} strokeDasharray="6 4" fill="none" />
                  <circle cx={x} cy={Y(0)} r={4.5}>
                    <title>Interpolated x = {step.x}</title>
                  </circle>
                </g>
              )}
              {"next" in step && slope !== null && (
                <g
                  className="construction"
                  key={"line-" + index}
                  stroke={lineColor}
                  strokeWidth="2"
                >
                  <title>
                    {secant
                      ? "Secant through x = " +
                        step.previousX +
                        " and x = " +
                        step.x
                      : "Tangent at x = " + step.x}
                  </title>
                  <path
                    fill="none"
                    strokeDasharray="7 4"
                    d={linePath(x, y, w, h, slope, radius, extent)}
                  />
                  {secant &&
                    step.previousX !== null &&
                    step.previousFx !== null && (
                      <rect
                        x={X(step.previousX) - 4.5}
                        y={Y(step.previousFx) - 4.5}
                        width="9"
                        height="9"
                        fill="white"
                      >
                        <title>
                          Previous point · ({step.previousX}, {step.previousFx})
                        </title>
                      </rect>
                    )}
                  {damped && step.next !== null && (
                    <>
                      <path
                        d={`M${x} ${Y(0)}H${X(step.next)}`}
                        stroke={lineColor}
                        strokeWidth={4}
                      >
                        <title>Accepted α = {step.alpha}</title>
                      </path>
                      {step.full !== null &&
                        step.full !== step.next &&
                        step.full >= min &&
                        step.full <= max && (
                          <path
                            d={`M${X(step.full) - 4} ${Y(0) - 4}l8 8m0 -8l-8 8`}
                            stroke="#98410a"
                          >
                            <title>Full step x = {step.full}</title>
                          </path>
                        )}
                    </>
                  )}
                  {step.next !== null && (
                    <circle cx={X(step.next)} cy={Y(0)} r="5" fill="white">
                      <title>Next x = {step.next}</title>
                    </circle>
                  )}
                </g>
              )}
              {!fixed && (
                <path
                  className="projection"
                  stroke="#121d25"
                  strokeDasharray="3 3"
                  d={`M${x} ${h / 2}V${y}`}
                />
              )}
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
              {past.map((previous) => {
                const i = previous.i;
                if (secant && i === index - 1) return null;
                if (
                  previous.x < min ||
                  previous.x > max ||
                  Math.abs(previous.fx - (fixed ? center : 0)) > extent
                )
                  return null;
                return (
                  <circle
                    key={i}
                    cx={X(previous.x)}
                    cy={Y(previous.fx)}
                    r="4"
                    fill="none"
                    stroke={stepColor(Math.max(0, i))}
                    strokeWidth="2"
                  >
                    <title>
                      {i < 0 ? "First value" : "Step " + (i + 1)} · (
                      {previous.x}, {previous.fx})
                    </title>
                  </circle>
                );
              })}
              <circle
                className="active-point"
                cx={x}
                cy={y}
                r="7.5"
                fill={color}
              />
              <circle
                className="active-point"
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
                　{fixed ? "g(x)" : "f(x)"} {format(hovered, 6)}
              </span>
            ) : offset ? (
              <span className="tip">
                {fixed ? "Δx, Δy" : "Δx"} from {offset}
              </span>
            ) : (
              <div className="legend">
                <span>{fixed ? "g(x)" : "f(x)"}</span>
                {fixed && (
                  <span className="interval-key">
                    <i className="tangent-key" aria-hidden="true" />y = x
                  </span>
                )}
                {"next" in step ? (
                  slope !== null && (
                    <span className="interval-key">
                      <i
                        className="tangent-key"
                        aria-hidden="true"
                        style={{ color: lineColor }}
                      />
                      {secant ? "Secant" : "Tangent"}
                    </span>
                  )
                ) : (
                  <span className="interval-key">
                    <i aria-hidden="true" style={{ color }} />
                    {interpolating ? step.kind : "Interval"}
                  </span>
                )}
                {damped && step.alpha !== null && (
                  <span className="interval-key">
                    <i
                      className="accepted-key"
                      aria-hidden="true"
                      style={{ color: lineColor }}
                    />
                    α = {format(step.alpha, 4)}
                  </span>
                )}
                {secant && step.previousX !== null && (
                  <span className="interval-key">
                    <i className="pair-key" style={{ color: lineColor }} />
                    Previous x
                  </span>
                )}
                <span>
                  {"next" in step || interpolating
                    ? "Current x"
                    : endpoint
                      ? "Root"
                      : "Midpoint"}
                </span>
              </div>
            )}
          </>
        )}
      </div>
      <div className="transport">
        <button
          aria-label="Previous iteration"
          disabled={!index}
          onClick={() => select(index - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label={playing ? "Pause" : "Play iterations"}
          disabled={single}
          onClick={togglePlay}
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
          onClick={() => select(index + 1)}
        >
          <ChevronRight />
        </button>
        <input
          aria-label="Iteration"
          aria-valuetext={
            endpoint ? "Endpoint" : `Step ${index + 1} of ${steps.length}`
          }
          aria-keyshortcuts="Space"
          title="Arrow keys to step · Home / End to jump · Space to play or pause"
          onKeyDown={(event) => {
            if (event.key !== " ") return;
            event.preventDefault();
            if (!event.repeat) togglePlay();
          }}
          type="range"
          min={1}
          max={steps.length}
          disabled={single}
          value={index + 1}
          onChange={(e) => select(+e.target.value - 1)}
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
