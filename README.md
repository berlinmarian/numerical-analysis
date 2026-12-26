# Numerical Analysis

An interactive Bisection Method experiment. Inspect how a sign-changing interval shrinks, play the trace, or select a table row to see its geometry. **Follow interval** keeps the active bracket in view. The summary always describes the final estimate. Export CSV preserves the unrounded numerical trace.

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

Use `x^3 - 4*x + 1` on [1, 2] with tolerance 0.000001. The fourth step considers [1.75, 1.875]. After 20 steps the estimate is approximately 1.860806465 with an interval-based error bound below 0.000001.

- Use explicit multiplication, decimal points, parentheses and the operators +, -, *, / and ^. Supported symbols include x, e, pi, sin, cos, tan, abs, sqrt, exp, log and ln. Angles use radians and both logarithms are natural.
- Choose a continuous real function with opposite endpoint signs or a root at an endpoint. Verify continuity independently. A pole can also cause a sign change. The plot uses finite samples and cannot certify continuity.
- The solver uses double precision. The tolerance applies to distance along x, not the magnitude of f(x). An endpoint solution has zero iterations. Exact zero means zero in floating-point evaluation.

## Development

- `backend/Core` contains the expression parser and bisection trace. It has no web dependencies.
- `backend/Api` exposes POST /api/bisection for the trace and POST /api/plot for curve samples.
- `frontend/src` contains the React form, SVG plot, playback controls and result table. Experiments are held in memory.

```sh
dotnet test backend/NumericalAnalysis.slnx
npm --prefix frontend test
npm --prefix frontend run build
```

To include the real API integration test while the local servers are running, run `VITE_TEST_ORIGIN=http://127.0.0.1:5173 npm --prefix frontend test`.
