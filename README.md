# Numerical Analysis

An interactive Bisection Method experiment. Inspect how a sign-changing interval shrinks, play the trace, or select a table row to see its geometry. **Follow interval** keeps the active bracket in view. The summary always describes the final estimate. Export CSV preserves the unrounded numerical trace.

## Inspect a calculation

1. Type a function to see its KaTeX preview. The C# expression parser supplies both the preview and the evaluator.
2. Run the calculation and select a step. The explanation shows the midpoint calculation, the signs of f(a), f(x) and f(b), and which endpoint changes. At the last step it explains why the solver stopped.
3. Switch between **Function plot** and **Convergence** without losing your place. Click the convergence curve or move the slider to select a step. The dashed line marks the tolerance. Zero is drawn separately because its logarithm is undefined.
4. The interval changes color each step and repeats every six steps. Enable **Show previous points** below the function plot to see earlier midpoints as small hollow circles in their original colors. The current point stays solid.
5. For very narrow intervals, **Follow interval** displays horizontal offsets (Δx) relative to the marked center.

## Numerical debugger

Open **Debugger** after a calculation to compare the previous and current values. The debugger controls playback of the recorded trace. The solver has already finished, so breakpoints leave the result and CSV unchanged.

Try the default example. Select `abs(fx) > abs(prev.fx)`, click **Add**, then **Continue**. Playback pauses at step 4. The interval width has halved, yet the residual magnitude has grown from about 0.092 to 0.296. **Next breakpoint** jumps directly to the next stop. **Restart** returns to the first step.

- Click a circle in **Iteration history** to pin a step. Filled circles mark pins. Highlighted step numbers show all active stops.
- Enter one comparison using `<`, `<=`, `==`, `!=`, `>=` or `>`. Compare a variable to a number or another variable, for example `width < 1e-3` or `bound <= tolerance`.
- Use `step`, `a`, `b`, `x`, `fa`, `fb`, `fx`, `width`, `bound` and `tolerance`. Use `abs(...)` for magnitude and `prev.` for the previous step. Comparisons with a missing previous value are false.
- A condition stops playback when it becomes true. It must become false and then true again to trigger another stop. Closing the debugger suspends breakpoints. Recalculating reuses them. **Reset** clears them.

## Run locally

Use the .NET 10 SDK, Node.js 22.12+ and npm. On macOS or Linux, run these commands from the repository root.

```sh
npm ci --prefix frontend
./dev.sh
```

Open [Bisection Method](http://127.0.0.1:5173/methods/bisection). The Vite development server proxies /api to ASP.NET Core on loopback port 5080. Alternatively, run these commands in separate terminals.

```sh
dotnet run --project backend/Api --urls http://127.0.0.1:5080
npm --prefix frontend run dev
```

## Example

Use `x^3 - 4*x + 1` on [1, 2] with tolerance 0.000001. At step 4 the midpoint of [1.75, 1.875] is 1.8125. Both f(1.75) and f(1.8125) are negative, so the next interval is [1.8125, 1.875]. After 20 steps the estimate is approximately 1.860806465 with an interval-based error bound below 0.000001.

- Use explicit multiplication, decimal points, parentheses and the operators +, -, *, / and ^. Supported symbols include x, e, pi, sin, cos, tan, abs, sqrt, exp, log and ln. Angles use radians and both logarithms are natural.
- Choose a continuous real function with opposite endpoint signs or a root at an endpoint. Verify continuity independently. A pole can also cause a sign change. The plot uses finite samples and cannot certify continuity.
- Try `1/(x-1.3)` on [1, 2]. The **Check continuity** warning is a heuristic for suspicious residual growth. In this case the reported radius describes the interval only. It cannot certify the presence of a root.
- The solver uses double precision. The tolerance applies to distance along x, not the magnitude of f(x). An endpoint solution has zero iterations. Exact zero means zero in floating-point evaluation.

## Development

- `backend/Core` contains the expression parser and bisection trace. It has no web dependencies.
- `backend/Api` exposes POST /api/bisection for the trace, POST /api/preview for the formula and POST /api/plot for curve samples.
- `frontend/src` contains the React form, SVG plot, playback controls and result table. Experiments are held in memory.

```sh
dotnet test backend/NumericalAnalysis.slnx
npm --prefix frontend test
npm --prefix frontend run build
```

To include the real API integration tests while the local servers are running, run `VITE_TEST_ORIGIN=http://127.0.0.1:5173 npm --prefix frontend test`.
