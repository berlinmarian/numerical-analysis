import { expect, test, type Page } from "@playwright/test";

async function checkLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  const split = await page
    .locator(".watch dd, .summary strong[title]")
    .evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return (
            range.getClientRects().length > 1 ||
            node.scrollWidth > node.clientWidth
          );
        })
        .map((node) => node.textContent),
    );
  expect(split).toEqual([]);
}

test("inspects a breakpoint, branches to Newton and protects saved results", async ({
  page,
}, info) => {
  await page.goto("/methods/bisection");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const slider = page.getByRole("slider", { name: "Iteration" });
  await expect(slider).toHaveValue("1");
  await slider.press("Space");
  await expect(button("Pause")).toBeVisible();
  await slider.press("End");
  await expect(slider).toHaveValue("20");
  await button("Debugger").press("Enter");
  await expect(page.getByLabel("Numerical debugger")).toBeFocused();
  await checkLayout(page);
  await page
    .locator(".debugger")
    .screenshot({ path: info.outputPath("debugger.png") });
  await slider.press("Home");
  await button("abs(fx) > abs(prev.fx)").press("Enter");
  await page.getByLabel("Breakpoint condition").press("Enter");
  await button("Next breakpoint").press("Enter");
  await expect(slider).toHaveValue("4");
  await expect(page.locator("tr[aria-current=true]")).toContainText("1.8125");
  await button("Branch from step 4").press("Enter");
  const method = page.getByLabel("Branch method");
  await expect(method).toBeFocused();
  await method.selectOption("newton-raphson");
  await expect(page.getByLabel("Branch Starting value (x₀)")).toHaveValue(
    "1.8125",
  );
  await button("Run branch").press("Enter");
  const offset = page.getByLabel("Comparison offset");
  await offset.press("ArrowRight");
  await expect(offset).toHaveValue("1");
  await expect(page.getByLabel("Experiment comparison")).toContainText(
    "Source · Step 5",
  );
  await checkLayout(page);
  await page
    .locator(".branch-panel")
    .screenshot({ path: info.outputPath("branch.png") });
  const fn = page.getByLabel("Function f(x)");
  const original = await fn.inputValue();
  const messages: string[] = [];
  page.once("dialog", async (dialog) => {
    messages.push(dialog.message());
    await dialog.dismiss();
  });
  await fn.fill("x");
  await expect(fn).toHaveValue(original);
  expect(messages[0]).toContain("1 saved branch");
  await expect(offset).toHaveValue("1");
  page.once("dialog", (dialog) => dialog.accept());
  await button("Reset").click();
  await expect(slider).toHaveValue("1");
  await expect(page.getByLabel("Saved branches")).toHaveCount(0);
});

test("reopens a method URL and compares a cycle to an explicit retry", async ({
  page,
}, info) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Open methods").click();
  await button("Single Equations").click();
  await page.getByRole("link", { name: "Newton-Raphson Method" }).click();
  await expect(page).toHaveURL("/methods/newton-raphson");
  await page.reload();
  await expect(page.getByLabel("Final result")).toContainText("Converged");
  await checkLayout(page);
  await button("Examples").click();
  await button("x^3 - 2*x + 2").press("Enter");
  await expect(page.getByLabel("Run diagnosis")).toContainText(
    "Cycle detected · Step 3",
  );
  await button("Inspect step 3").press("Enter");
  await expect(page.getByLabel("Iteration", { exact: true })).toHaveValue("3");
  await button("Prepare retry").press("Enter");
  await expect(page.getByLabel("Branch Starting value (x₀)")).toHaveValue("-1");
  await expect(page.getByLabel("Saved branches")).toHaveCount(0);
  await button("Run branch").press("Enter");
  const comparison = page.getByLabel("Experiment comparison");
  await expect(comparison).toContainText("Cycle detectedConverged");
  await expect(comparison).toContainText("-1.76929");
  await expect(page.getByLabel("Final result")).toContainText("Cycle detected");
  await expect(comparison.getByRole("img")).toBeVisible();
  await checkLayout(page);
  await page
    .locator(".branches")
    .screenshot({ path: info.outputPath("retry.png") });
});

test("preserves a narrow bracket at the last step", async ({ page }, info) => {
  await page.goto("/methods/bisection");
  await expect(page.getByLabel("Final result")).toContainText("Converged");
  await page.getByLabel("Tolerance (ε)").fill("1e-14");
  await page.getByRole("button", { name: "Run calculation" }).click();
  const slider = page.getByRole("slider", { name: "Iteration" });
  await slider.press("End");
  await expect(slider).toHaveValue("47");
  await page.getByRole("button", { name: "Branch from step 47" }).click();
  const row = page.locator("tr[aria-current=true] td");
  for (const [col, label] of [
    [1, "Lower bound (a)"],
    [2, "Upper bound (b)"],
  ] as const) {
    const full = await row.nth(col).getAttribute("title");
    const input = page.getByLabel("Branch " + label);
    await expect(input).toHaveValue(full!);
    expect(
      await input.evaluate((node: HTMLInputElement) => {
        const style = getComputedStyle(node);
        const context = document.createElement("canvas").getContext("2d")!;
        context.font = style.fontSize + " " + style.fontFamily;
        return (
          context.measureText(node.value).width +
            parseFloat(style.paddingLeft) +
            parseFloat(style.paddingRight) <=
          node.clientWidth
        );
      }),
    ).toBe(true);
  }
  await page.getByRole("button", { name: "Run branch" }).click();
  await expect(page.getByLabel("Experiment comparison")).toContainText(
    "ConvergedConverged",
  );
  await checkLayout(page);
  await page
    .locator(".branch-panel")
    .screenshot({ path: info.outputPath("precision.png") });
});

test("explores a secant and compares all three solvers", async ({
  page,
}, info) => {
  await page.goto("/methods/secant");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const result = page.getByLabel("Final result");
  await expect(result).toContainText("Converged");
  await expect(result).toContainText("Iterations5");
  await expect(page.locator(".evaluations")).toContainText("evaluations · 7");
  await expect(
    page.getByRole("img", {
      name: /secant through x = 1 and x = 2, next x = 1.333/,
    }),
  ).toBeVisible();
  await expect(
    page.locator('.plot .graph svg path[stroke-width="2.8"]'),
  ).toHaveAttribute("d", /^M/);
  await expect(page.locator("#preview .katex")).toBeVisible();
  await checkLayout(page);
  await page
    .locator(".work")
    .screenshot({ path: info.outputPath("secant.png") });
  await expect(page.getByRole("link", { name: "Export CSV" })).toHaveAttribute(
    "download",
    "secant.csv",
  );
  await expect(page.getByRole("link", { name: "Export CSV" })).toHaveAttribute(
    "href",
    /previous_x%2Cprevious_fx/,
  );
  await button("Follow secant").click();
  await button("Debugger").click();
  await page.getByLabel("Breakpoint condition").fill("xprev == 2");
  await button("Add breakpoint").click();
  await button("Next breakpoint").click();
  await expect(page.getByLabel("Iteration", { exact: true })).toHaveValue("2");
  await expect(page.getByLabel("Step explanation")).toContainText(
    "Step 2 · Secant",
  );
  await button("Convergence").click();
  await expect(
    page.getByRole("img", { name: /by iteration, step 2/ }),
  ).toBeVisible();
  await button("Restart").click();
  await button("Branch from step 1").click();
  const method = page.getByLabel("Branch method");
  await expect(page.getByLabel("Branch First value (x₀)")).toHaveValue("1");
  await expect(page.getByLabel("Branch Second value (x₁)")).toHaveValue("2");
  await method.selectOption("bisection");
  await expect(page.getByLabel("Branch Lower bound (a)")).toHaveValue("1");
  await expect(page.getByLabel("Branch Upper bound (b)")).toHaveValue("2");
  await button("Run branch").click();
  await expect(page.getByLabel("Experiment comparison")).toContainText(
    "Function evaluations722",
  );
  await method.selectOption("newton-raphson");
  await expect(page.getByLabel("Branch Starting value (x₀)")).toHaveValue("2");
  await button("Run branch").click();
  const runs = page.getByRole("table", { name: "All runs for this function" });
  await expect(runs.getByRole("row")).toHaveCount(4);
  for (const [name, count] of [
    ["Secant", "7"],
    ["Bisection", "22"],
    ["Newton-Raphson", "5"],
  ]) {
    const row = runs.getByRole("row").filter({ hasText: name });
    await expect(row.getByRole("cell").nth(6)).toHaveText(count);
  }
  await checkLayout(page);
  await page
    .locator(".overview")
    .screenshot({ path: info.outputPath("all-runs.png") });
});

test("diagnoses a horizontal secant and opens an editable retry", async ({
  page,
}, info) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Open methods").click();
  await button("Single Equations").click();
  await page.getByRole("link", { name: "Secant Method" }).click();
  await expect(page.getByLabel("Final result")).toContainText("Converged");
  await button("Examples").click();
  await button("x^2 + 1").click();
  await expect(page.getByLabel("Run diagnosis")).toContainText(
    "Zero denominator",
  );
  await expect(page.getByLabel("Final result")).toContainText("Iterations0");
  await expect(button("Play iterations")).toBeDisabled();
  await expect(
    page.locator('.plot .graph svg path[stroke-width="2.8"]'),
  ).toHaveAttribute("d", /^M/);
  await checkLayout(page);
  await page
    .locator(".plot")
    .screenshot({ path: info.outputPath("horizontal.png") });
  await button("Prepare retry").click();
  await expect(page.getByLabel("Branch Second value (x₁)")).toHaveValue("");
  await expect(page.getByLabel("Saved branches")).toHaveCount(0);
  await expect(
    page.getByLabel("First value (x₀)", { exact: true }),
  ).toHaveValue("-1");
  await button("Reset").click();
  await expect(page.getByLabel("Final result")).toContainText("Converged");
});

test("tracks Brent interpolation, fallback and the retained interval", async ({
  page,
}, info) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/methods/brent");
  await expect(page.getByLabel("Final result")).toContainText(
    /Converged|Exact root/,
  );
  await expect(page.getByLabel("Step explanation")).toContainText(
    "Step 1 · Secant",
  );
  await expect(page.getByRole("link", { name: "Export CSV" })).toHaveAttribute(
    "download",
    "brent.csv",
  );
  await button("Debugger").click();
  await button("iqi == 1").click();
  await button("Add breakpoint").click();
  await button("Next breakpoint").click();
  await expect(page.getByLabel("Step explanation")).toContainText("· IQI");
  await expect(page.locator(".construction path")).toHaveAttribute("d", /Q/);
  await expect(page.locator("#preview .katex")).toBeVisible();
  await checkLayout(page);
  await page
    .locator(".work")
    .screenshot({ path: info.outputPath("brent.png"), animations: "disabled" });
  await button("Examples").click();
  await button("x^10 - 1").click();
  await expect(page.locator(".history tbody")).toContainText("Bisection");
  await button("bisected == 1").click();
  await button("Add breakpoint").click();
  await button("Next breakpoint").click();
  await expect(page.getByLabel("Step explanation")).toContainText(
    "· Bisection",
  );
  await expect(page.getByLabel("Step explanation")).toContainText("midpoint");
  await button("Convergence").click();
  await expect(
    page.getByRole("img", { name: /Error bound by iteration/ }),
  ).toBeVisible();
});

test("backtracks a Newton step and compares the full Newton domain error", async ({
  page,
}, info) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/methods/damped-newton");
  await expect(page.getByLabel("Final result")).toContainText(
    /Converged|Exact root/,
  );
  await expect(page.getByLabel("Step explanation")).toContainText(
    "Accepted α = 0.25",
  );
  await expect(page.getByLabel("Step explanation")).toContainText(
    "Backtracks = 2",
  );
  await expect(page.getByRole("link", { name: "Export CSV" })).toHaveAttribute(
    "download",
    "damped-newton.csv",
  );
  await expect(page.locator("#preview .katex")).toBeVisible();
  await checkLayout(page);
  await page.locator(".work").screenshot({
    path: info.outputPath("damping.png"),
    animations: "disabled",
  });
  await button("Branch from step 1").click();
  await page.getByLabel("Branch method").selectOption("newton-raphson");
  await button("Run branch").click();
  await expect(page.getByLabel("Branch diagnosis")).toContainText(
    "Domain error",
  );
  await page.getByLabel("Branch method").selectOption("damped-newton");
  await page.getByLabel("Branch Initial damping (α₀)").fill("0.5");
  await button("Run branch").click();
  await expect(page.getByLabel("Experiment comparison")).toContainText(
    "α₀ = 0.5",
  );
  await checkLayout(page);
});

test("animates the drawer and playback and honors reduced motion", async ({
  page,
}) => {
  await page.goto("/methods/bisection");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page.getByLabel("Final result")).toContainText("Converged");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => {
    document.addEventListener("transitionrun", (event) => {
      const element = event.target as Element;
      if (element.matches(".drawer") && event.propertyName === "transform")
        element.setAttribute("data-slide", "yes");
      if (element.matches(".active-point") && event.propertyName === "cx")
        element.setAttribute("data-motion", "yes");
    });
  });
  await button("Open methods").click();
  const drawer = page.getByRole("dialog", { name: "Methods" });
  await expect(drawer.getByRole("link")).toHaveCount(0);
  await button("Single Equations").click();
  await button("Nonlinear Systems").click();
  await expect(
    drawer.getByRole("region", { name: /Single Equations/ }).getByRole("link"),
  ).toHaveCount(7);
  await expect(drawer).toHaveAttribute("data-slide", "yes");
  await expect(
    drawer.getByRole("region", { name: /Nonlinear Systems/ }).getByRole("link"),
  ).toHaveText(["Broyden’s Method", "Newton Method for Systems"]);
  await expect(
    drawer.getByRole("region", { name: /Single Equations/ }).getByRole("link"),
  ).toHaveText([
    "Bisection Method",
    "Brent’s Method",
    "Damped Newton Method",
    "Fixed-Point Iteration",
    "Newton-Raphson Method",
    "Regula Falsi",
    "Secant Method",
  ]);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await button("Play iterations").click();
  await expect(page.locator(".active-point").first()).toHaveAttribute(
    "data-motion",
    "yes",
  );
  await button("Pause").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("Next iteration").click();
  await expect(page.locator(".active-point").first()).toHaveCSS(
    "transition-duration",
    "0s",
  );
  await button("Open methods").click();
  await expect(drawer).toHaveCSS("transition-duration", "0s");
  await expect(drawer.getByRole("link")).toHaveCount(0);
  await button("Single Equations").click();
  await button("Single Equations").click();
  await expect(drawer.getByRole("link")).toHaveCount(0);
  await button("Single Equations").click();
  await drawer.getByRole("link", { name: "Brent’s Method" }).click();
  await expect(
    page.getByRole("heading", { name: "Brent’s Method" }),
  ).toBeVisible();
});

test("explores both nonlinear system traces", async ({ page }, info) => {
  await page.goto("/");
  await page.getByLabel("Open methods").click();
  await page.getByRole("button", { name: "Nonlinear Systems" }).click();
  await page.getByRole("link", { name: "Newton Method for Systems" }).click();
  await expect(page.locator(".system-result").first()).toContainText(
    "5 iterations",
  );
  await expect(page.locator(".system-result").last()).toContainText(
    "7 iterations",
  );
  await checkLayout(page);
  await page.screenshot({
    path: info.outputPath("systems.png"),
    fullPage: true,
  });
  await page.getByLabel("Next step", { exact: true }).click();
  await expect(page.getByRole("slider")).toHaveValue("1");
  await page.getByRole("button", { name: "Convergence" }).click();
  async function expectSingleCurve(count: number) {
    const chart = page.getByLabel("Residual norms by iteration");
    const curve = chart.locator("polyline");
    await expect(curve).toHaveCount(1);
    expect((await curve.getAttribute("points"))?.split(" ")).toHaveLength(
      count,
    );
    await expect(chart.locator("..")).not.toContainText(/Newton|Broyden/);
  }
  await expectSingleCurve(6);
  await page.locator(".system-result").last().click();
  await expect(page).toHaveURL(/methods\/broyden$/);
  await page.reload();
  await expect(page.locator("tbody tr")).toHaveCount(8);
  await page.getByRole("button", { name: "Convergence" }).click();
  await expectSingleCurve(8);
  await page.getByLabel("f(x, y) = 0").fill("x+y");
  await page.getByLabel("g(x, y) = 0").fill("2*x+2*y+1");
  await page.getByRole("button", { name: "Run experiment" }).click();
  await expect(page.locator(".system-result").first()).toContainText(
    "Singular Jacobian",
  );
  await checkLayout(page);
});

test("resamples contours, follows iterates and debugs a system branch", async ({
  page,
}, info) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/methods/newton-system");
  await button("Zoom in").click();
  await expect(page.locator(".system-span")).toHaveText("Span 2");
  await button("Zoom out").click();
  await expect(page.locator(".system-span")).toHaveText("Span 4");
  await button("Follow point").click();
  await button("Show step 5").click();
  await expect(page.getByText(/Offsets from/)).toBeVisible();
  await expect(page.getByLabel("Step explanation")).toContainText(
    "Stop · Converged",
  );
  await button("Reset view").click();
  await expect(page.getByText(/Offsets from/)).toHaveCount(0);
  await button("Show step 0").click();
  await button("Debugger").click();
  await button("residual <= tolerance").click();
  await button("Add breakpoint").click();
  await button("Next breakpoint").click();
  await expect(page.locator(".debug-status")).toContainText(
    "Breakpoint hit · Step 5",
  );
  await button("Breakpoint at step 1").click();
  await button("Restart").click();
  await button("Continue").click();
  await expect(page.locator(".debug-status")).toContainText(
    "Breakpoint hit · Step 1",
  );
  await expect(page.getByLabel("Step explanation")).toContainText("Jₖ s");
  await checkLayout(page);
  await button("Branch from step 1").click();
  const form = page.getByRole("form", { name: "Branch parameters" });
  const exactX = await page
    .locator("tbody tr")
    .nth(1)
    .locator("td")
    .nth(2)
    .getAttribute("title");
  await expect(form.getByLabel("Branch x₀")).toHaveValue(exactX!);
  await form.getByLabel("Branch method").selectOption("broyden");
  await form.getByLabel("Branch tolerance").fill("0,000001");
  await button("Run branch").click();
  await expect(page).toHaveURL(/methods\/broyden$/);
  await button("Next step").click();
  await expect(page.getByLabel("Step explanation")).toContainText("rank-one");
  await checkLayout(page);
  await page.screenshot({
    path: info.outputPath("branch.png"),
    fullPage: true,
  });
  await button("Back to original").click();
  await expect(page.getByRole("slider")).toHaveValue("1");
  await expect(page.getByLabel("Starting y₀")).toHaveValue("-1");
  await button("Debugger").click();
  await expect(button("Breakpoint at step 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button("Branch #1 · Broyden").click();
  await expect(page.getByLabel("Tolerance (ε)")).toHaveValue("0,000001");
});

test("diagnoses a singular linearization and restarts at an editable point", async ({
  page,
}) => {
  await page.goto("/methods/newton-system");
  await page.getByLabel("f(x, y) = 0").fill("x^2 - 1");
  await page.getByLabel("g(x, y) = 0").fill("y");
  await page.getByLabel("Starting x₀").fill("0");
  await page.getByRole("button", { name: "Run experiment" }).click();
  const issue = page.getByLabel("Failure diagnosis");
  await expect(issue).toContainText("zero first column");
  await expect(issue).toContainText("conflict");
  await issue.getByText("Prepare retry").click();
  await page.getByLabel("Branch x₀").fill("2");
  await page.getByRole("button", { name: "Run branch" }).click();
  await expect(
    page.getByRole("button", { name: "Back to original" }),
  ).toBeVisible();
  await expect(page.locator(".system-result").first()).toContainText(
    "Converged",
  );
  await page.getByText("Back to original").click();
  await expect(issue).toBeVisible();
  await checkLayout(page);
});

test("follows the cobweb and diagnoses a two-cycle", async ({ page }, info) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Open methods").click();
  await button("Single Equations").click();
  await page.getByRole("link", { name: "Fixed-Point Iteration" }).click();
  await expect(page.getByLabel("Final result")).toContainText("Converged");
  await expect(page.getByLabel("Iteration function g(x)")).toHaveValue(
    "cos(x)",
  );
  await expect(page.locator(".cobweb path")).toHaveCount(2);
  await button("Show step 5").click();
  await expect(page.locator(".cobweb path")).toHaveCount(6);
  await checkLayout(page);
  await page.locator(".work").screenshot({
    path: info.outputPath("cobweb.png"),
    animations: "disabled",
  });
  await button("Follow point").click();
  await button("Convergence").click();
  await expect(page.getByRole("img", { name: /g\(x\) − x/ })).toBeVisible();
  await button("Examples").click();
  await button("2/x").click();
  await expect(page.getByLabel("Run diagnosis")).toContainText("period 2");
  await button("Branch from step 1").click();
  await page.getByLabel("Branch method").selectOption("newton-raphson");
  await expect(page.locator(".source-point")).toContainText(
    "Branch · f(x) = (2/x)-x",
  );
  await button("Run branch").click();
  await expect(page.locator(".comparison")).toContainText("Converged");
  await checkLayout(page);
});

test("shows the Regula Falsi secant and breaks on a held endpoint", async ({
  page,
}, info) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/methods/regula-falsi");
  await expect(page.getByLabel("Final result")).toContainText("Converged");
  await expect(page.locator(".construction path")).toHaveAttribute("d", /L/);
  await expect(page.getByLabel("Step explanation")).toContainText("1.333333");
  await expect(
    page.getByLabel("Step explanation").locator(".katex"),
  ).toBeVisible();
  await checkLayout(page);
  await page.locator(".work").screenshot({
    path: info.outputPath("regula.png"),
    animations: "disabled",
  });
  await button("Examples").click();
  await button("x^10 - 1").click();
  await expect(page.getByLabel("Run diagnosis")).toContainText(
    "100 consecutive steps",
  );
  await button("Debugger").click();
  await button("held >= 5").click();
  await button("Add breakpoint").click();
  await button("Next breakpoint").click();
  await expect(page.getByLabel("Step explanation")).toContainText(
    "b held for 5 steps",
  );
  await expect(page.getByRole("link", { name: "Export CSV" })).toHaveAttribute(
    "download",
    "regula-falsi.csv",
  );
  await checkLayout(page);
});
