import { startsAtEndpoint, type Calculation, type SolverStep } from "./model";

function values(step: SolverStep, previous?: SolverStep) {
  const { x, fx } = step;
  if ("gx" in step) return [x, step.gx, step.dgx, fx, Math.abs(fx)];
  if ("retained" in step)
    return [step.a, step.b, x, fx, step.bound, step.retained];
  if ("kind" in step) return [step.kind, step.a, step.b, x, fx, step.bound];
  if ("alpha" in step)
    return [x, fx, step.dfx, step.full, step.alpha, step.backtracks, step.next];
  if ("previousX" in step)
    return [step.previousX, step.previousFx, x, fx, step.next];
  if ("dfx" in step)
    return [x, fx, step.dfx, step.next, previous ? x - previous.x : null];
  return [step.a, step.b, x, fx, step.bound];
}

function headings(first: SolverStep, metric: string, endpoint: boolean) {
  if ("gx" in first)
    return {
      columns: ["x", "g(x)", "g′(x)", "g(x) − x", metric],
      header: "step,x,g(x),g_prime,residual,abs_residual",
    };
  if ("retained" in first)
    return {
      columns: [
        "Lower (a)",
        "Upper (b)",
        "x",
        "f(x)",
        "Width left",
        "Held steps",
      ],
      header: "step,a,b,x,f(x),bracket_width,held_steps",
    };
  if ("kind" in first)
    return {
      columns: ["Step type", "Lower (a)", "Upper (b)", "x", "f(x)", metric],
      header: "step,type,a,b,x,f(x),bracket_width",
    };
  if ("alpha" in first)
    return {
      columns: [
        "x",
        "f(x)",
        "f′(x)",
        "Full step x",
        "Accepted α",
        "Backtracks",
        "Next x",
      ],
      header: "step,x,f(x),dfx,full_x,alpha,backtracks,next_x",
    };
  if ("previousX" in first)
    return {
      columns: ["Previous x", "f(previous x)", "x", "f(x)", "Next x"],
      header: "step,previous_x,previous_fx,x,f(x),next_x",
    };
  if ("dfx" in first)
    return {
      columns: ["x", "f(x)", "f′(x)", "Next x", "Δx from prev."],
      header: "step,x,f(x),dfx,next_x,dx_from_previous",
    };
  return {
    columns: [
      "Lower (a)",
      "Upper (b)",
      endpoint ? "Root (x)" : "Midpoint (x)",
      "f(x)",
      metric,
    ],
    header:
      "iteration,a,b,x,f(x)," +
      (metric === "Interval radius" ? "interval_radius" : "error_bound"),
  };
}

export function historyData(trace: Calculation, metric: string) {
  const endpoint = startsAtEndpoint(trace);
  const { columns, header } = headings(trace.steps[0], metric, endpoint);
  const rows = trace.steps.map((s, i) => values(s, trace.steps[i - 1]));
  const csv = [
    header,
    ...rows.map((row, i) => [endpoint ? 0 : i + 1, ...row].join(",")),
  ].join("\n");
  return { columns, rows, csv };
}
