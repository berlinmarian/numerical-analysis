# Numerical Analysis

Explore root finding with **Bisection Method**, **Brent’s Method**, **Damped Newton Method**, **Fixed-Point Iteration**, **Newton-Raphson Method**, **Regula Falsi** and **Secant Method**. Open the methods menu at the top left. Each time you open it, both groups start collapsed. Click a category heading to expand or collapse its methods independently. Play the trace or select a table row to see its geometry. The summary always describes the final result. Export CSV preserves unrounded values.

## Nonlinear Systems

Choose [Newton Method for Systems](http://127.0.0.1:5173/methods/newton-system) or [Broyden’s Method](http://127.0.0.1:5173/methods/broyden). Enter the left sides of two equations in x and y, each equal to zero. Use explicit multiplication. Run once to calculate both traces, then select a result row to inspect that method.

The thesis example uses `x^2 + y^2 - 5` and `exp(x) + y - 1` from (1, −1) with tolerance 1e-8. Newton takes five updates and Broyden takes seven with the initial Jacobian. Both reach approximately (1.083790491, −1.955862513). Choose Identity to investigate a different initial matrix.

- Newton computes the Jacobian by forward-mode differentiation. Broyden uses a direct rank-one update. The table starts at k = 0. The step norm measures the move into the displayed point.
- Convergence plots the selected method’s Euclidean residual norm on a logarithmic scale. The dashed line marks the tolerance. Use Compare results to inspect both methods’ final values. Step tolerance indicates a small update with residual still above tolerance.
- **Zoom in** and **Zoom out** center on the selected point. **Follow point** adjusts the span to the incoming step, keeping the previous point in view. At high zoom, Δx and Δy are offsets from the printed center. **Reset view** restores the original bounds. Each window samples a fresh 96 × 96 grid. Narrow features can be missed and discontinuities can appear as contours. Inspect the residual to verify a solution.
- **Step explanation** shows the residual vector, the linear solve for the outgoing step and the next estimate. At the last point it gives the stop reason.

### Debug a system and branch from a step

1. In the Newton thesis example, open **Debugger** and add `residual <= tolerance`. **Next breakpoint** jumps to step 5. Pin step 1 in the table and restart playback to pause there.
2. Inspect `x`, `y`, `f`, `g`, `residual`, `dx`, `dy`, `norm`, `det` and `m11` through `m22`. The displacement and its norm describe the incoming step. Matrix entries refer to the Jacobian or Broyden approximation. A small determinant depends on scale and is not a singularity test.
3. Use **Branch from step 1** to try Broyden with the exact recorded coordinates. Both methods run from the edited start. Broyden initializes a new matrix at that point. Earlier updates belong to the source run.
4. **Saved branches** compares the remaining source steps with each branch. Select either end of the row to inspect that run. Breakpoints stay with their trace. Reopen **Debugger** to use them. Branches live in page memory until you replace the experiment or leave the page.

For a singular example, enter `x^2 - 1` and `y` from (0, −1). The first column of the Jacobian vanishes. The first linearized equation requires 0 = 1, so no update satisfies both rows. **Prepare retry** opens a branch. Enter x₀ = 2 and run it to compare. A singular linearization alone does not establish whether the nonlinear system has a solution.

## Inspect Bisection Method

1. Type a function to see its KaTeX preview. The C# expression parser supplies both the preview and the evaluator.
2. Run the calculation and select a step. The explanation shows the midpoint calculation, the signs of f(a), f(x) and f(b), and which endpoint changes. At the last step it explains why the solver stopped.
3. Switch between **Function plot** and **Convergence** without losing your place. Click the convergence curve or move the slider to select a step. The dashed line marks the tolerance. Zero is drawn separately because its logarithm is undefined.
4. The interval changes color each step and repeats every six steps. Enable **Show previous points** below the function plot to see earlier midpoints as small hollow circles in their original colors. The current point stays solid.
5. For very narrow intervals, **Follow interval** displays horizontal offsets (Δx) relative to the marked center.

## Inspect Brent’s Method

Open [Brent’s Method](http://127.0.0.1:5173/methods/brent). Choose a continuous function and a sign-changing bracket. This root finder uses Brent–Dekker interpolation with a Bisection fallback. For `x^3 - x - 2` on [1, 2], the first step uses a secant. Step 2 uses inverse quadratic interpolation (IQI). The dashed construction shows the interpolation and the solid marker shows the evaluated point.

- **Iteration history** gives the bracket before each step. The explanation shows why that step was chosen and which interval remains. The retained width bounds the error in x under the continuity assumption. The solver stops at an exact zero, |f(x)| ≤ ε or width ≤ ε. If both initial residuals already meet ε, only an exact zero or the width criterion is used to avoid early termination on uniformly small functions.
- **Reference experiment** — For `cos(x) - x` on [0, 1] at ε = 1e-8, the initial estimate 1 and four updates give x ≈ 0.7390851295647751 with residual ≈ 6.11e-9. The thesis counts five states. The app counts four updates. Brent’s interpolation test uses the previous step lengths and a precision-adjusted minimum step. It bisects when enforcing that minimum could repeat an endpoint.
- Try `x^10 - 1` on [0, 2] with the breakpoint `bisected == 1` to see why a proposal was rejected. Try `iqi == 1` to inspect a three-point interpolation.
- A regular branch starts from the displayed interval. **Prepare retry** after an iteration limit starts from the retained interval with fresh interpolation history.

## Inspect Damped Newton Method

Open [Damped Newton Method](http://127.0.0.1:5173/methods/damped-newton). With `log(x)` from 10 the full Newton proposal is about −13.026, outside the domain. Starting with α₀ = 1, the line search halves α twice and accepts x ≈ 4.24354 at α = 0.25. Try a Newton-Raphson branch from step 1 to compare the domain error.

The solver tries `x − α f(x) / f′(x)` starting at the chosen α₀ each iteration, with 0 < α₀ ≤ 1. It allows up to 20 halvings. A trial must stay within ±10¹², evaluate to a finite value and strictly reduce the residual to at most `(1 − 0.0001 α) |f(x)|`. Rejected function evaluations count toward the total. Each accepted point contributes one iteration. The solver stops successfully at |f(x)| ≤ ε.

The solid axis segment marks the accepted displacement. A cross marks the full Newton proposal when distinct and in view. Use **Follow tangent** to inspect a single update. Debugger exposes `full`, `alpha` and `backtracks` alongside the Newton variables. Try `backtracks > 0`.

## Inspect Fixed-Point Iteration

Open [Fixed-Point Iteration](http://127.0.0.1:5173/methods/fixed-point). Enter the right side of x = g(x). Each update sets x to g(x). The cobweb connects the map to the diagonal y = x. Use **Follow point** to inspect the last few updates.

- Try `(x + 2/x)/2` from 2, then `2/x` from 2. Both maps fix √2. The first converges and the second cycles between 2 and 1.
- The stopping test uses |g(x) − x| ≤ ε. The debugger exposes `gx`, `dgx` and the signed residual `fx`. The derivative helps interpret local behavior and is optional for the iteration.
- A branch to a root finder solves f(x) = g(x) − x. A branch in the other direction uses g(x) = x + f(x). The transformed expression is shown before running. This mapping can diverge.

## Inspect Regula Falsi

Open [Regula Falsi](http://127.0.0.1:5173/methods/regula-falsi). Classical false position intersects a secant with the x-axis, then replaces the endpoint with the same sign as the sampled value. Choose a continuous function and a sign-changing interval. The method uses the same width and residual stopping checks as Brent. Convergence shows |f(x)|. The table records the remaining width separately.

Try `x^10 - 1` on [0, 2] with the breakpoint `held >= 5`. Endpoint b stays fixed. Inspect the slow progress or branch to Bisection.

## Inspect Newton-Raphson Method

Open [Newton-Raphson Method](http://127.0.0.1:5173/methods/newton-raphson). Enter a function and starting value. The C# parser computes the slope with forward-mode automatic differentiation. The dashed tangent meets the x-axis at the next estimate, marked by a hollow circle. Use **Follow tangent** to keep the current update in view.

With `x^3 - 4*x + 1` at x₀ = 2, the first slope is 8 and the next estimate is 2 − 1/8 = 1.875. Step 1 is the starting point. Each iteration adds one evaluated point, so three updates produce four rows. The final row has no next estimate. Δx measures the change from the previous row.

**Convergence** plots the residual magnitude |f(x)|. Newton-Raphson stops successfully when |f(x)| ≤ ε. Bisection uses a bound on distance along x. The same tolerance can represent very different accuracies across these methods, especially near a flat root.

- Try `x^3 - 2*x + 2` from 0. The estimates repeat 0 → 1 → 0 and the solver reports **Cycle detected**.
- Try `x^2 + 1` from 0. The horizontal tangent produces **Zero derivative**. An undefined or non-finite derivative stops the run as **Undefined slope**.
- Accepted estimates must stay within ±10¹². A step outside this range, an invalid function value, a rounded-away update or the iteration limit stops the trace at the last evaluated point.

## Inspect Secant Method

Open [Secant Method](http://127.0.0.1:5173/methods/secant). The default experiment uses `x^2 - 2` with x₀ = 1 and x₁ = 2. The square marks the previous point, the solid circle marks the current point and the hollow circle marks the next estimate. **Follow secant** keeps the pair and the intersection in view.

The dashed line through (1, −1) and (2, 2) crosses the x-axis at 4/3. Each update keeps the current point and replaces the older one with a newly evaluated estimate. The next pair is (2, 4/3).

- Step 1 shows the starting pair. If the first point already satisfies the tolerance, the solver returns immediately after one evaluation. Otherwise each accepted update adds one row. With ε = 0.000001 the example takes 5 updates and 7 function evaluations.
- **Convergence** plots |f(x)| at the current point. The solver stops when |f(x)| ≤ ε. Starting values must be distinct and within ±10¹². They can have function values of the same sign.
- Try `x^2 + 1` from −1 and 1. Both heights are 2, so the secant is horizontal. **Zero denominator** stops the solver. **Prepare retry** leaves the second value open for review. This particular function has no real root.
- A repeated ordered pair indicates a cycle. An intersection outside the supported range, an undefined function value, rounding to either point, or the iteration limit can also stop the run.

## Numerical debugger

Open **Debugger** after a calculation to compare the previous and current values. The debugger controls playback of the recorded trace. The solver has already finished, so breakpoints leave the result and CSV unchanged.

Menu, control, chart and playback transitions follow the system’s reduced motion preference. Focus the iteration slider to use the arrow keys for single steps, Home and End for the first and last points, and Space to play or pause. The comparison slider also supports the arrow keys.

Try the default Bisection example. Select `abs(fx) > abs(prev.fx)`, click **Add**, then **Continue**. Playback pauses at step 4. The interval width has halved, yet the residual magnitude has grown from about 0.092 to 0.296. **Next breakpoint** jumps directly to the next stop. **Restart** returns to the first step.

- Click a circle in **Iteration history** to pin a step. Filled circles mark pins. Highlighted step numbers show all active stops.
- Enter one comparison using `<`, `<=`, `==`, `!=`, `>=` or `>`. Compare a variable to a number or another variable, for example `width < 1e-3` or `bound <= tolerance`.
- Single-equation methods expose `step`, `x`, `fx` and `tolerance`. Use `abs(...)` for magnitude and `prev.` for the previous step. Comparisons with missing values are false.
- Bisection adds `a`, `b`, `fa`, `fb`, `width` and `bound`. Newton-Raphson adds `dfx` (slope), `dx` (change from the previous x) and `next` (accepted next x). Try `abs(dx) > 0.1` in the default Newton-Raphson example to stop at step 2.
- Secant adds `xprev`, `fprev`, `dx` and `next`. The first two refer to the older point in the current pair. `prev.fx` reads the preceding row. Try `xprev == 2` in the default Secant example.
- A condition stops playback when it becomes true. It must become false and then true again to trigger another stop. Closing the debugger suspends breakpoints. For single equations, recalculating reuses them and **Reset** clears them.

## Branch and compare experiments

1. In the default Bisection experiment, select step 4 or use the residual increase breakpoint. Click **Branch from step 4** below the plot or debugger.
2. Choose **Newton-Raphson Method** under **Branch method**. The selected midpoint becomes x₀ = 1.8125. Keep the default tolerance and click **Run branch**.
3. Compare the stop reasons, iteration counts and final estimates. The source takes 16 more steps after step 4. The branch takes three updates. Each method uses its own stopping criterion, so equal tolerance settings do not guarantee equal accuracy.
4. Click the comparison graph or move the offset slider. Offset 0 pairs the selected source point with the first evaluated branch point. Both curves use |f(x)| on a shared logarithmic scale. A zero residual has its own row. Each curve ends at its own last point.

The function stays fixed. A Bisection branch starts with the selected bracket. When switching from Newton-Raphson to Bisection, the form suggests bounds only if a neighboring estimate has the opposite sign or one point is a root. Otherwise enter a suitable interval. Check continuity before using a sign change.

To compare three methods, start at step 1 of the default Secant example. Run a Bisection branch with [1, 2], then a Newton-Raphson branch from 2. **All runs** appears under the comparison after the second branch. It shows full totals for the source and all saved branches. A branch into Secant uses the selected point as x₁ and proposes a distinct companion when available.

**Function evaluations** counts calls made by the solver, including starting values and failed domain evaluations. Plot samples are excluded. Newton-Raphson computes the function and derivative in one combined call. Counts describe how many calls were made. Their computational costs can differ.

Each successful **Run branch** adds a separate entry to **Saved branches**, including its origin step and inputs. Closing the panel keeps these runs in memory. Editing the source, running a new example, rerunning or resetting asks for confirmation before clearing them. Cancel keeps the source, branches and breakpoints. The page also requests a browser warning on navigation or reload while branches exist. Browsers can suppress this warning. Leaving the page can lose your work.

## Diagnose a stopped run

When a calculation returns a trace with a warning, the diagnosis shows the stopping step, the recorded values and a suggested change. **Inspect step** selects that point in the original plot and table. **Prepare retry** opens an editable branch. Review the inputs and choose **Run branch** to compare results. An unsuccessful branch gets its own diagnosis below the comparison. Input errors that produce no trace remain in the parameter form.

Try the Newton-Raphson example `x^3 - 2*x + 2` from 0. The solver visits 0, 1 and 0. Step 3 repeats step 1. The retry reflects 1 across 0 to suggest −1, which converges near −1.769292 in this example. The comparison starts at the first occurrence of the repeated point so the original cycle stays visible. A different starting point can lead to a different root or another failure.

- At the Bisection iteration limit, the retry starts with the last bracket. Its budget accounts for repeating the current midpoint and the estimated number of halvings needed to meet the original tolerance. Rounding and the 500-iteration cap can prevent success.
- At the Newton-Raphson iteration limit, continuing from the last estimate is suggested only when the residual decreased on the last update and the slope is usable.
- A possible discontinuity requires a new interval. A horizontal or undefined tangent, a domain error or a range limit requires a new starting value. A precision limit leaves tolerance blank for explicit review.

No retry runs automatically. The original trace, parameters and breakpoints stay available.

## Daily development

Use the .NET 10 SDK, Node.js 22.12+, npm and macOS or Linux. From the repository root, install dependencies once with `npm ci --prefix frontend`. Repeat after frontend dependencies change.

Start both servers in one terminal:

```sh
./dev.sh
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Keep the terminal open. Vite updates React and CSS on save and forwards API requests to port 5080. For C# edits, wait for dotnet watch to apply the change or restart the API, then run the experiment again or refresh the page. Refreshing clears unsaved branches. Press Ctrl+C to stop both servers.

## Bisection example

Use `x^3 - 4*x + 1` on [1, 2] with tolerance 0.000001. At step 4 the midpoint of [1.75, 1.875] is 1.8125. Both f(1.75) and f(1.8125) are negative, so the next interval is [1.8125, 1.875]. After 20 steps the estimate is approximately 1.860806465 with an interval-based error bound below 0.000001.

- Use explicit multiplication, decimal points, parentheses and the operators +, -, *, / and ^. Supported symbols include x, e, pi, sin, cos, tan, abs, sqrt, exp, log and ln. Angles use radians and both logarithms are natural.
- Choose a continuous real function with opposite endpoint signs or a root at an endpoint. Verify continuity independently. A pole can also cause a sign change. The plot uses finite samples and cannot certify continuity.
- Try `1/(x-1.3)` on [1, 2]. The **Check continuity** warning is a heuristic for suspicious residual growth. In this case the reported radius describes the interval only. It cannot certify the presence of a root.
- The solver uses double precision. The tolerance applies to distance along x, not the magnitude of f(x). An endpoint solution has zero iterations. Exact zero means zero in floating-point evaluation.

## Development

- `backend/Core` contains the expression parser, automatic differentiation and all nine solvers. It has no web dependencies.
- `backend/Api` exposes POST /api/bisection, POST /api/brent, POST /api/damped-newton, POST /api/fixed-point, POST /api/regula-falsi, POST /api/newton-raphson and POST /api/secant for traces, POST /api/systems for both 2×2 traces and contours, POST /api/systems/contours for resampling, POST /api/preview for the formula and POST /api/plot for curve samples.
- `frontend/src` contains the React form, SVG plot, playback controls and result table. Experiments are held in memory.

```sh
dotnet test backend/NumericalAnalysis.slnx
npm --prefix frontend test
npm --prefix frontend run build
```

To include the real API integration tests while the local servers are running, run `VITE_TEST_ORIGIN=http://127.0.0.1:5173 npm --prefix frontend test`.

## Local combined build (Release snapshot)

Use this to check the packaged app. Port 5081 serves the last build. Source changes require rebuilding and restarting this version.

After installing the frontend dependencies, run these commands from the repository root.

```sh
npm --prefix frontend run build:local
dotnet backend/Api/bin/Release/net10.0/Api.dll --urls http://127.0.0.1:5081
```

ASP.NET Core serves the compiled React files and API on [the same origin](http://127.0.0.1:5081). All nine method URLs support direct navigation and reload. `GET /health` returns a JSON status. The eleven API endpoints share a fixed window of 120 requests per client IP every 10 seconds. Excess requests return HTTP 429. Revisit client IP handling and limits when choosing a hosting provider or reverse proxy.

The source and branch calculations use `experimentInput` in `frontend/src/model.ts`. Version 1 records the method, expression, tolerance, iteration limit and the active method's starting parameters. Playback, results and inactive form fields stay outside this input. No experiment is persisted.

## Browser tests

Stop any server on port 5081 before running the suite. Playwright starts and stops its own local combined build. Install Chromium once and rerun the install command after Playwright updates.

```sh
cd frontend
npx playwright install chromium --only-shell
npm run test:e2e
```

The tests cover desktop, tablet and phone viewports in headless Chromium. Screenshots for the debugger, comparison, retry and high-precision branch are stored in `frontend/test-results/`. The GitHub Actions workflow runs the .NET, Vitest and Playwright checks on pushes and pull requests. It has no deployment step.
