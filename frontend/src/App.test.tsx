// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";

const trace = {
  status: "Iteration limit",
  steps: [
    { a: 1, b: 2, fa: -2, fb: 1, x: 1.5, fx: -1.625, bound: 0.5 },
    { a: 1.5, b: 2, fa: -1.625, fb: 1, x: 1.75, fx: -0.640625, bound: 0.25 },
  ],
};

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, options: RequestInit) => {
      if (url === "/api/plot") return Response.json([0, 1]);
      if (url === "/api/preview") {
        const expression = JSON.parse(String(options.body)).function;
        return expression === "x^"
          ? Response.json({ error: "Incomplete power" }, { status: 400 })
          : Response.json({ latex: "{x}^{2}" });
      }
      const { a, b } = JSON.parse(String(options.body));
      if (a >= b) return Response.json({ error: "Use a < b" }, { status: 400 });
      return Response.json(trace);
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("moves the plot and slider together when a row is selected", async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole("cell", { name: "1.75" }));
  expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
    "[1.5, 2]",
  );
  expect((screen.getByRole("slider") as HTMLInputElement).value).toBe("2");
  fireEvent.click(screen.getByLabelText("Previous iteration"));
  expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
    "[1, 2]",
  );
});

it("removes stale results, shows the API error and recovers after reset", async () => {
  render(<App />);
  await screen.findByRole("table");
  fireEvent.change(screen.getByLabelText("Lower bound (a)"), {
    target: { value: "10" },
  });
  expect(screen.queryByRole("table")).toBeNull();
  fireEvent.click(screen.getByText("Run calculation"));
  await screen.findByText("Use a < b");
  expect(screen.queryByText(/Calculating/)).toBeNull();
  fireEvent.click(screen.getByText("Reset"));
  await screen.findByRole("table");
  expect(screen.queryByText("Use a < b")).toBeNull();
});

it("explains the active decision and keeps selection across graph views", async () => {
  render(<App />);
  await screen.findByText(/Replace a with x/);
  expect(screen.getByText("[1.5, 2]")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Convergence" }));
  const graph = screen.getByRole("img", {
    name: /Error bound by iteration, step 1/,
  });
  fireEvent.click(graph, { clientX: 610 });
  expect(screen.getByText("Stop · Iteration limit")).toBeTruthy();
  expect(screen.getByLabelText("Iteration")).toHaveProperty("value", "2");
  fireEvent.click(screen.getByRole("button", { name: "Function plot" }));
  expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
    "[1.5, 2]",
  );
});

it("previews input without running a new calculation and clears stale formulae", async () => {
  render(<App />);
  await screen.findByRole("table");
  const input = screen.getByLabelText("Function f(x)");
  fireEvent.change(input, { target: { value: "x^" } });
  await screen.findByText("Incomplete power");
  fireEvent.change(input, { target: { value: "x^2" } });
  expect(screen.queryByText("Incomplete power")).toBeNull();
  await screen.findByText("f(x) = {x}^{2}");
  expect(screen.queryByRole("table")).toBeNull();
});

it("shows only earlier midpoints and reuses the original interval colors on rewind", async () => {
  render(<App />);
  const toggle = await screen.findByRole("button", {
    name: "Show previous points",
  });
  const interval = () =>
    screen.getByRole("img").querySelector("rect")!.getAttribute("fill");
  const rings = () =>
    screen.getByRole("img").querySelectorAll('circle[fill="none"]');
  const first = interval();
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(screen.getByLabelText("Next iteration"));
  expect(interval()).not.toBe(first);
  expect(rings()).toHaveLength(0);
  fireEvent.click(toggle);
  expect(rings()).toHaveLength(1);
  expect(rings()[0].getAttribute("stroke")).toBe(first);
  expect(rings()[0].textContent).toContain("Step 1");
  fireEvent.click(screen.getByLabelText("Previous iteration"));
  expect(rings()).toHaveLength(0);
  expect(interval()).toBe(first);
  fireEvent.click(screen.getByLabelText("Show step 2"));
  expect(rings()).toHaveLength(1);
  fireEvent.click(toggle);
  expect(rings()).toHaveLength(0);
});
