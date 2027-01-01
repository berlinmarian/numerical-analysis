export type Step = {
  a: number;
  b: number;
  x: number;
  fa: number;
  fb: number;
  fx: number;
  bound: number;
};
export type Trace = { steps: Step[]; status: string };
export const examples = [
  { function: "x^3 - 4*x + 1", a: "1", b: "2" },
  { function: "cos(x) - x", a: "0", b: "1" },
  { function: "x^2 - 2", a: "1", b: "2" },
  { function: "exp(-x) - x", a: "0", b: "1" },
  { function: "log(x) - 1", a: "2", b: "4" },
];
export const initial = {
  ...examples[0],
  x0: "2",
  x1: "1",
  damping: "0.25",
  tolerance: "0.000001",
  limit: "100",
};
export type Fields = typeof initial;

export async function post<T>(
  path: string,
  data: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(10000)])
      : AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(
      body?.error ||
        "Calculation unavailable. Check the inputs and API connection.",
    );
  }
  return response.json();
}

export function format(n: number, digits = 8) {
  if (n === 0) return "0";
  if (Math.abs(n) < 1e-5 || Math.abs(n) >= 1e8) return n.toExponential(4);
  return String(+n.toPrecision(digits));
}

export type FixedPointStep = {
  x: number;
  gx: number;
  dgx: number | null;
  fx: number;
  next: number | null;
};
export type RegulaStep = Step & {
  kind: "Regula Falsi";
  retained: number;
  reason: string;
};
export type NewtonStep = {
  x: number;
  fx: number;
  dfx: number | null;
  next: number | null;
};
export type SecantStep = {
  previousX: number | null;
  previousFx: number | null;
  x: number;
  fx: number;
  next: number | null;
};
export type BrentStep = Step & {
  kind: "Endpoint" | "Minimum step" | "Bisection" | "Secant" | "IQI";
  reason: string;
};
export type DampedStep = NewtonStep & {
  full: number | null;
  alpha: number | null;
};
export type SolverStep =
  | Step
  | BrentStep
  | FixedPointStep
  | RegulaStep
  | NewtonStep
  | DampedStep
  | SecantStep;
export type Calculation = {
  steps:
    | Step[]
    | BrentStep[]
    | FixedPointStep[]
    | RegulaStep[]
    | NewtonStep[]
    | DampedStep[]
    | SecantStep[];
  status: string;
  evaluations?: number;
};
export const newtonExamples = [
  { function: "x^3 - 4*x + 1", x0: "2" },
  { function: "cos(x) - x", x0: "1" },
  { function: "x^2 - 2", x0: "1" },
  { function: "x^3 - 2*x + 2", x0: "0" },
  { function: "x^2 + 1", x0: "0" },
];

export const secantExamples = [
  { function: "x^2 - 2", x0: "1", x1: "2" },
  { function: "cos(x) - x", x0: "0", x1: "1" },
  { function: "x^3 - 4*x + 1", x0: "1", x1: "2" },
  { function: "x^2 + 1", x0: "-1", x1: "1" },
  { function: "log(x)", x0: "4", x1: "5" },
];

export function measure(step: SolverStep) {
  return "bound" in step && !("retained" in step)
    ? step.bound
    : Math.abs(step.fx);
}

export const methods = {
  bisection: "Bisection Method",
  brent: "Brent’s Method",
  "damped-newton": "Damped Newton Method",
  "fixed-point": "Fixed-Point Iteration",
  "newton-raphson": "Newton-Raphson Method",
  "regula-falsi": "Regula Falsi",
  secant: "Secant Method",
};
export const labels = {
  x0: "Starting value (x₀)",
  x1: "Second value (x₁)",
  damping: "Damping (α)",
  a: "Lower bound (a)",
  b: "Upper bound (b)",
  tolerance: "Tolerance (ε)",
  limit: "Max iterations",
};
export type Method = keyof typeof methods;
export const examplesByMethod = {
  bisection: examples,
  brent: [
    { function: "x^3 - x - 2", a: "1", b: "2" },
    { function: "x^10 - 1", a: "0", b: "2" },
    { function: "1/(x-1.3)", a: "1", b: "2" },
    ...examples,
  ],
  "damped-newton": [{ function: "log(x)", x0: "10" }, ...newtonExamples],
  "fixed-point": [
    { function: "cos(x)", x0: "1" },
    { function: "(x + 2/x)/2", x0: "2" },
    { function: "2/x", x0: "2" },
    { function: "exp(-x)", x0: "1" },
    { function: "2*x", x0: "1" },
  ],
  "newton-raphson": newtonExamples,
  "regula-falsi": [
    { function: "x^3 - x - 2", a: "1", b: "2" },
    { function: "x^10 - 1", a: "0", b: "2" },
    ...examples,
  ],
  secant: secantExamples,
} satisfies Record<Method, Partial<Fields>[]>;

// Reproducible inputs stay independent of the form, playback and API response.
export function experimentInput(method: Method, values: Fields) {
  const common = {
    function: values.function,
    tolerance: +values.tolerance,
    limit: +values.limit,
  };
  if (method === "damped-newton")
    return {
      version: 1,
      method,
      parameters: { ...common, x0: +values.x0, damping: +values.damping },
    } as const;
  if (method === "secant")
    return {
      version: 1,
      method,
      parameters: { ...common, x0: +values.x0, x1: +values.x1 },
    } as const;
  return method === "newton-raphson" || method === "fixed-point"
    ? ({
        version: 1,
        method,
        parameters: { ...common, x0: +values.x0 },
      } as const)
    : ({
        version: 1,
        method,
        parameters: { ...common, a: +values.a, b: +values.b },
      } as const);
}

export type ExperimentInput = ReturnType<typeof experimentInput>;

export function calculate(input: ExperimentInput, signal?: AbortSignal) {
  return post<Calculation>(input.method, input.parameters, signal);
}

export function startsAtEndpoint(trace: Calculation) {
  const first = trace.steps[0];
  return (
    trace.status === "Endpoint root" ||
    ("kind" in first && first.kind === "Endpoint")
  );
}

export function iterations(trace: Calculation) {
  if (startsAtEndpoint(trace)) return 0;
  const last = trace.steps[trace.steps.length - 1];
  const terminal =
    "next" in last || ("kind" in last && last.kind === "Endpoint");
  return trace.steps.length - (terminal ? 1 : 0);
}

export function isSuccess(status: string) {
  return (
    status === "Converged" ||
    status === "Exact root" ||
    status === "Exact fixed point" ||
    status === "Endpoint root"
  );
}
