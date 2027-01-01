// @vitest-environment jsdom
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Optional integration test against the same development proxy as the browser.
const origin = import.meta.env.VITE_TEST_ORIGIN;
beforeEach(() => {
  const request = globalThis.fetch;
  vi.stubGlobal("fetch", (url: string, options: RequestInit) =>
    request(new URL(url, origin), options),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
it.skipIf(!origin)(
  "loads real samples, rejects an invalid interval and runs again",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    expect(screen.getAllByRole("row")).toHaveLength(21);
    expect(
      screen.getByRole("region", { name: "Final result" }).textContent,
    ).toContain("1.860806465");
    await waitFor(() =>
      expect(
        document
          .querySelector(".graph path[stroke='#008de1']")
          ?.getAttribute("d")?.length,
      ).toBeGreaterThan(1000),
    );
    fireEvent.change(screen.getByLabelText("Lower bound (a)"), {
      target: { value: "10" },
    });
    fireEvent.click(screen.getByText("Run calculation"));
    await screen.findByText(/Use a < b/);
    fireEvent.click(screen.getByText("Reset"));
    await screen.findByText("Converged");
  },
);

it.skipIf(!origin)(
  "uses the parser for the preview, step 4 and zero error at an endpoint",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    fireEvent.click(screen.getByLabelText("Show step 4"));
    expect(screen.getByText("[1.8125, 1.875]")).toBeTruthy();
    expect(screen.getByText(/Replace a with x/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Show step 20"));
    expect(screen.getByText(/The error bound meets/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Function f(x)"), {
      target: { value: "sqrt(x)-1" },
    });
    await screen.findByText("f(x) = \\sqrt{x} - 1");
    fireEvent.click(screen.getByText("Run calculation"));
    await screen.findByText("Endpoint check");
    fireEvent.click(screen.getByRole("button", { name: "Convergence" }));
    const svg = screen.getByRole("img", { name: /step 0: 0/ });
    expect(svg.outerHTML).not.toMatch(/NaN|Infinity/);
  },
);

it.skipIf(!origin)(
  "retains precision in the final estimate and distinguishes narrow axis ticks",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    fireEvent.change(screen.getByLabelText("Tolerance (ε)"), {
      target: { value: "1e-13" },
    });
    fireEvent.click(screen.getByText("Run calculation"));
    await screen.findByText("Converged");
    const estimate = screen
      .getByRole("region", { name: "Final result" })
      .querySelector("strong[title]")!;
    expect(estimate.textContent).toBe(estimate.getAttribute("title"));
    fireEvent.click(
      screen.getAllByRole("button", { name: /Show step/ }).at(-1)!,
    );
    fireEvent.click(screen.getByRole("button", { name: "Follow interval" }));
    await screen.findByText(/Δx from/);
    const labels = Array.from(
      document.querySelectorAll(".graph text[text-anchor=middle]"),
      (node) => node.textContent,
    );
    expect(labels.length).toBeGreaterThan(1);
    expect(new Set(labels).size).toBe(labels.length);
  },
);

it.skipIf(!origin)(
  "identifies a possible pole without claiming an error bound",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    fireEvent.change(screen.getByLabelText("Function f(x)"), {
      target: { value: "1/(x-1.3)" },
    });
    fireEvent.click(screen.getByText("Run calculation"));
    await screen.findByText("Check continuity");
    fireEvent.click(screen.getByRole("button", { name: "Prepare retry" }));
    expect(screen.getByLabelText("Branch Lower bound (a)")).toHaveProperty(
      "value",
      "",
    );
    expect(screen.getByLabelText("Branch Upper bound (b)")).toHaveProperty(
      "value",
      "",
    );
    expect(screen.queryByLabelText("Experiment comparison")).toBeNull();
    expect(screen.queryByText("Root estimate")).toBeNull();
    expect(
      screen.getByRole("columnheader", { name: "Interval radius" }),
    ).toBeTruthy();
  },
);

it.skipIf(!origin)(
  "cycles interval colors, preserves the trail across views and trims it on rewind",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    fireEvent.click(
      screen.getByRole("button", { name: "Show previous points" }),
    );
    const color = () =>
      screen.getByRole("img").querySelector("rect")!.getAttribute("fill");
    const colors = [color()];
    for (let i = 2; i <= 7; i++) {
      fireEvent.change(screen.getByLabelText("Iteration"), {
        target: { value: String(i) },
      });
      colors.push(color());
    }
    expect(new Set(colors.slice(0, 6)).size).toBe(6);
    expect(colors[6]).toBe(colors[0]);
    const trail = () =>
      Array.from(
        screen.getByRole("img").querySelectorAll('circle[fill="none"]'),
        (c) => c.getAttribute("stroke"),
      );
    expect(trail()).toEqual(colors.slice(0, 6));
    fireEvent.click(screen.getByText("Convergence"));
    expect(screen.queryByText("Show previous points")).toBeNull();
    fireEvent.click(screen.getByLabelText("Show step 4"));
    fireEvent.click(screen.getByText("Function plot"));
    expect(trail()).toEqual(colors.slice(0, 3));
  },
);

it.skipIf(!origin)(
  "pauses at a residual increase, exposes values and continues to a pinned step",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    fireEvent.click(screen.getByText("Debugger"));
    fireEvent.click(
      screen.getByRole("button", { name: "abs(fx) > abs(prev.fx)" }),
    );
    fireEvent.click(screen.getByLabelText("Add breakpoint"));
    fireEvent.click(screen.getByLabelText("Breakpoint at step 5"));
    fireEvent.click(screen.getByLabelText("Play iterations"));
    await waitFor(
      () =>
        expect(screen.getByRole("status").textContent).toContain(
          "Breakpoint hit · Step 4",
        ),
      { timeout: 4000 },
    );
    expect(screen.getByRole("slider")).toHaveProperty("value", "4");
    expect(screen.getByText("0.091796875", { selector: "dt+dd" })).toBeTruthy();
    expect(
      screen.getByText("-0.295654296875", { selector: "dd" }),
    ).toBeTruthy();
    expect(screen.getByText("[1.8125, 1.875]")).toBeTruthy();
    fireEvent.click(screen.getByText("Continue"));
    await waitFor(
      () =>
        expect(screen.getByRole("status").textContent).toContain(
          "Breakpoint hit · Step 5",
        ),
      { timeout: 2000 },
    );
    fireEvent.click(screen.getByText("Restart"));
    fireEvent.click(screen.getByText("Next breakpoint"));
    expect(screen.getByRole("slider")).toHaveProperty("value", "4");
  },
  9000,
);

it.skipIf(!origin)(
  "links Newton tangents, residuals, CSV and method-specific debugger values",
  async () => {
    history.replaceState(null, "", "/methods/newton-raphson");
    try {
      render(<App />);
      await screen.findByText("Converged");
      expect(screen.getByLabelText("Starting value (x₀)")).toHaveProperty(
        "value",
        "2",
      );
      const graph = screen.getByRole("img");
      expect(graph.getAttribute("aria-label")).toContain(
        "slope 8, next x = 1.875",
      );
      expect(graph.textContent).toContain("Tangent at x = 2");
      const csv = screen.getByText("Export CSV").getAttribute("href")!;
      const rows = decodeURIComponent(csv).split("\n");
      expect(rows[1]).toBe("1,2,1,8,1.875,");
      expect(rows[2].split(",").at(-1)).toBe("-0.125");
      fireEvent.click(screen.getByLabelText("Follow tangent"));
      fireEvent.click(screen.getByText("Debugger"));
      const add = (value: string) => {
        fireEvent.change(screen.getByLabelText("Breakpoint condition"), {
          target: { value },
        });
        fireEvent.click(screen.getByLabelText("Add breakpoint"));
      };
      add("width < 1");
      expect(screen.getByText(/Enter one comparison/)).toBeTruthy();
      add("abs(dx) > 0.1");
      fireEvent.click(screen.getByText("Next breakpoint"));
      expect(screen.getByRole("status").textContent).toContain(
        "Breakpoint hit · Step 2",
      );
      expect(screen.getByText("-0.125", { selector: "dd" })).toBeTruthy();
      fireEvent.click(screen.getByText("Convergence"));
      expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
        "|f(x)| by iteration, step 2: 0.091796875",
      );
      fireEvent.click(screen.getByText("Examples"));
      fireEvent.click(
        screen.getByText("x^3 - 2*x + 2", { selector: "button" }),
      );
      await screen.findByText("Cycle detected");
      expect(screen.getAllByRole("row")).toHaveLength(4);
      fireEvent.click(screen.getByText("Examples"));
      fireEvent.click(screen.getByText("x^2 + 1", { selector: "button" }));
      await screen.findByText("Zero derivative");
      expect(screen.getByLabelText("Play iterations")).toHaveProperty(
        "disabled",
        true,
      );
      expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
        "slope 0",
      );
      expect(screen.queryByText("Root estimate")).toBeNull();
      fireEvent.click(screen.getByText("Reset"));
      await screen.findByText("Converged");
    } finally {
      history.replaceState(null, "", "/");
    }
  },
);

it.skipIf(!origin)(
  "compares a Newton branch with the remaining source trace and recalls multiple runs",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    fireEvent.click(screen.getByLabelText("Show step 4"));
    fireEvent.click(screen.getByText("Branch from step 4"));
    const target = screen.getByLabelText("Branch method");
    fireEvent.change(target, { target: { value: "newton-raphson" } });
    expect(screen.getByLabelText("Branch Starting value (x₀)")).toHaveProperty(
      "value",
      "1.8125",
    );
    fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
    const panel = await screen.findByRole("region", {
      name: "Experiment comparison",
    });
    const lines = panel.querySelectorAll("polyline");
    expect(lines).toHaveLength(2);
    const points = Array.from(lines, (l) =>
      l.getAttribute("points")!.split(" "),
    );
    expect(points[0]).toHaveLength(17);
    expect(points[1][0]).toEqual(points[0][0]);
    expect(panel.textContent).toContain("Source · Step 4");
    expect(panel.textContent).toContain("Branch · Step 1");
    fireEvent.change(screen.getByLabelText("Comparison offset"), {
      target: { value: "16" },
    });
    expect(panel.textContent).toContain("Source · Step 20");
    expect(panel.textContent).toContain("Branch · Finished");
    expect(screen.getByLabelText("Iteration")).toHaveProperty("value", "4");
    fireEvent.change(target, { target: { value: "bisection" } });
    expect(screen.getByLabelText("Branch Lower bound (a)")).toHaveProperty(
      "value",
      "1.75",
    );
    expect(screen.getByLabelText("Branch Upper bound (b)")).toHaveProperty(
      "value",
      "1.875",
    );
    fireEvent.change(screen.getByLabelText("Branch Max iterations"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
    const comparison = await screen.findByLabelText("Experiment comparison");
    expect(comparison.textContent).toContain(
      "Stop reasonConvergedIteration limit",
    );
    const overview = screen.getByRole("table", {
      name: "All runs for this function",
    });
    expect(overview.querySelectorAll("tbody tr")).toHaveLength(3);
    expect(overview.textContent).toContain("Iteration limit");
    fireEvent.click(screen.getByLabelText("Close branch"));
    fireEvent.click(screen.getByLabelText("Show step 6"));
    fireEvent.change(screen.getByLabelText("Saved branches"), {
      target: { value: "0" },
    });
    expect(screen.getByLabelText("Iteration")).toHaveProperty("value", "4");
    expect(screen.getByLabelText("Branch method")).toHaveProperty(
      "value",
      "newton-raphson",
    );
    expect(screen.getByLabelText("Branch Max iterations")).toHaveProperty(
      "value",
      "100",
    );
  },
);

it.skipIf(!origin)(
  "runs Bisection from a Newton step without inventing a bracket",
  async () => {
    history.replaceState(null, "", "/methods/newton-raphson");
    try {
      render(<App />);
      await screen.findByText("Converged");
      fireEvent.click(screen.getByText("Branch from step 1"));
      fireEvent.change(screen.getByLabelText("Branch method"), {
        target: { value: "bisection" },
      });
      expect(screen.getByLabelText("Branch Lower bound (a)")).toHaveProperty(
        "value",
        "",
      );
      fireEvent.change(screen.getByLabelText("Branch Lower bound (a)"), {
        target: { value: "1" },
      });
      fireEvent.change(screen.getByLabelText("Branch Upper bound (b)"), {
        target: { value: "2" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
      const comparison = await screen.findByRole("region", {
        name: "Experiment comparison",
      });
      expect(comparison.textContent).toContain("Total iterations320");
      expect(screen.getByLabelText("Starting value (x₀)")).toHaveProperty(
        "value",
        "2",
      );
    } finally {
      history.replaceState(null, "", "/");
    }
  },
);

it.skipIf(!origin)(
  "inspects a cycle and recovers in an independent branch after review",
  async () => {
    history.replaceState(null, "", "/methods/newton-raphson");
    try {
      render(<App />);
      await screen.findByText("Converged");
      fireEvent.click(screen.getByText("Examples"));
      fireEvent.click(screen.getByRole("button", { name: "x^3 - 2*x + 2" }));
      const issue = await screen.findByLabelText("Run diagnosis");
      expect(issue.textContent).toContain("Cycle detected · Step 3");
      fireEvent.click(screen.getByText("Inspect step 3"));
      expect(screen.getByLabelText("Iteration")).toHaveProperty("value", "3");
      fireEvent.click(screen.getByText("Cycle start · Step 1"));
      expect(screen.getByLabelText("Iteration")).toHaveProperty("value", "1");
      fireEvent.click(screen.getByRole("button", { name: "Prepare retry" }));
      expect(
        screen.getByLabelText("Branch Starting value (x₀)"),
      ).toHaveProperty("value", "-1");
      expect(screen.queryByLabelText("Experiment comparison")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
      const comparison = await screen.findByLabelText("Experiment comparison");
      expect(comparison.textContent).toContain("Cycle detectedConverged");
      expect(comparison.textContent).toContain("-1.76929");
      expect(
        screen.getByRole("spinbutton", { name: "Starting value (x₀)" }),
      ).toHaveProperty("value", "0");
      expect(screen.getByLabelText("Final result").textContent).toContain(
        "Cycle detected",
      );
      fireEvent.change(screen.getByLabelText("Branch Starting value (x₀)"), {
        target: { value: "0" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
      expect(
        (await screen.findByLabelText("Branch diagnosis")).textContent,
      ).toContain("Cycle detected");
      vi.stubGlobal("confirm", () => true);
      fireEvent.click(screen.getByText("Reset"));
      await screen.findByText("Converged");
      expect(screen.queryByLabelText("Run diagnosis")).toBeNull();
    } finally {
      history.replaceState(null, "", "/");
    }
  },
);

it.skipIf(!origin)(
  "retries Bisection from the final bracket at the requested accuracy",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    fireEvent.change(screen.getByLabelText("Max iterations"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByText("Run calculation"));
    await screen.findByText("Iteration limit");
    fireEvent.click(screen.getByRole("button", { name: "Prepare retry" }));
    expect(screen.getByLabelText("Iteration")).toHaveProperty("value", "2");
    expect(screen.getByLabelText("Branch Lower bound (a)")).toHaveProperty(
      "value",
      "1.5",
    );
    expect(screen.getByLabelText("Branch Max iterations")).toHaveProperty(
      "value",
      "19",
    );
    expect(screen.getByLabelText("Branch Tolerance (ε)")).toHaveProperty(
      "value",
      "0.000001",
    );
    fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
    const comparison = await screen.findByLabelText("Experiment comparison");
    expect(comparison.textContent).toContain("Iteration limitConverged");
    expect(screen.getByLabelText("Final result").textContent).toContain(
      "Iteration limit",
    );
  },
);

it.skipIf(!origin)(
  "requires a new start after a horizontal tangent and preserves the failed source",
  async () => {
    history.replaceState(null, "", "/methods/newton-raphson");
    try {
      render(<App />);
      await screen.findByText("Converged");
      fireEvent.change(screen.getByLabelText("Function f(x)"), {
        target: { value: "x^2 - 2" },
      });
      fireEvent.change(screen.getByLabelText("Starting value (x₀)"), {
        target: { value: "0" },
      });
      fireEvent.click(screen.getByText("Run calculation"));
      expect(
        (await screen.findByLabelText("Run diagnosis")).textContent,
      ).toContain("f′(x) = 0");
      fireEvent.click(screen.getByRole("button", { name: "Prepare retry" }));
      const field = screen.getByLabelText(
        "Branch Starting value (x₀)",
      ) as HTMLInputElement;
      expect(field.validity.valueMissing).toBe(true);
      fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
      expect(screen.queryByLabelText("Experiment comparison")).toBeNull();
      fireEvent.change(field, { target: { value: "1" } });
      fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
      const result = await screen.findByLabelText("Experiment comparison");
      expect(result.textContent).toContain("Zero derivativeConverged");
      expect(screen.getByLabelText("Final result").textContent).toContain(
        "Zero derivative",
      );
    } finally {
      history.replaceState(null, "", "/");
    }
  },
);

it.skipIf(!origin)(
  "continues Secant from the final pair after one update",
  async () => {
    history.replaceState(null, "", "/methods/secant");
    try {
      render(<App />);
      await screen.findByText("Converged");
      fireEvent.change(
        screen.getByRole("spinbutton", { name: "Max iterations" }),
        {
          target: { value: "1" },
        },
      );
      fireEvent.click(screen.getByText("Run calculation"));
      const diagnosis = await screen.findByLabelText("Run diagnosis");
      expect(diagnosis.textContent).toContain("Iteration limit · Step 2");
      fireEvent.click(screen.getByRole("button", { name: "Prepare retry" }));
      expect(screen.getByLabelText("Branch First value (x₀)")).toHaveProperty(
        "value",
        "2",
      );
      expect(
        +(screen.getByLabelText("Branch Second value (x₁)") as HTMLInputElement)
          .value,
      ).toBeCloseTo(4 / 3, 14);
      fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
      const comparison = await screen.findByLabelText("Experiment comparison");
      expect(comparison.textContent).toContain("Iteration limitConverged");
      expect(comparison.textContent).toContain("Function evaluations36");
      expect(
        screen.getByRole("spinbutton", { name: "Max iterations" }),
      ).toHaveProperty("value", "1");
    } finally {
      history.replaceState(null, "", "/");
    }
  },
);

it.skipIf(!origin)(
  "seeds a Secant branch from a Bisection midpoint and its opposite endpoint",
  async () => {
    render(<App />);
    await screen.findByText("Converged");
    fireEvent.click(screen.getByText("Branch from step 1"));
    fireEvent.change(screen.getByLabelText("Branch method"), {
      target: { value: "secant" },
    });
    expect(screen.getByLabelText("Branch First value (x₀)")).toHaveProperty(
      "value",
      "2",
    );
    expect(screen.getByLabelText("Branch Second value (x₁)")).toHaveProperty(
      "value",
      "1.5",
    );
    fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
    const panel = await screen.findByLabelText("Experiment comparison");
    expect(panel.textContent).toContain("ConvergedConverged");
    const curves = Array.from(
      panel.querySelectorAll("polyline"),
      (line) => line.getAttribute("points")!.split(" ")[0],
    );
    expect(curves).toHaveLength(2);
    expect(curves[0]).toBe(curves[1]);
  },
);
