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
