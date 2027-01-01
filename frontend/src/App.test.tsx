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

it("does not accept invalid or repeated conditions and supports disabling and clearing", async () => {
  render(<App />);
  await screen.findByRole("table");
  fireEvent.click(screen.getByText("Debugger"));
  const input = screen.getByLabelText("Breakpoint condition");
  function add(condition: string) {
    fireEvent.change(input, { target: { value: condition } });
    fireEvent.click(screen.getByLabelText("Add breakpoint"));
  }
  add("x < 1 && f()");
  expect(screen.getByText(/Enter one comparison/)).toBeTruthy();
  add("step==2");
  add("step == 2");
  expect(screen.getByText(/already in the list/)).toBeTruthy();
  const next = screen.getByRole("button", { name: "Next breakpoint" });
  const checkbox = screen.getByLabelText("step == 2");
  fireEvent.click(checkbox);
  expect(next).toHaveProperty("disabled", true);
  fireEvent.click(checkbox);
  fireEvent.click(next);
  expect(screen.getByRole("status").textContent).toContain(
    "Breakpoint hit · Step 2",
  );
  fireEvent.click(screen.getByText("Clear all"));
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByText(/already in the list/)).toBeNull();
  add("step == 99");
  expect(screen.getByText("No match")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Remove step == 99"));
  expect(screen.queryByText("No match")).toBeNull();
});

it("keeps conditional stops separate from step pins across closing and recalculating", async () => {
  render(<App />);
  await screen.findByRole("table");
  const toggle = screen.getByText("Debugger");
  fireEvent.click(toggle);
  fireEvent.change(screen.getByLabelText("Breakpoint condition"), {
    target: { value: "width < prev.width" },
  });
  fireEvent.click(screen.getByLabelText("Add breakpoint"));
  const pin = screen.getByLabelText("Breakpoint at step 2");
  expect(pin.getAttribute("aria-pressed")).toBe("false");
  expect(pin.closest("tr")?.hasAttribute("data-stop")).toBe(true);
  fireEvent.click(pin);
  fireEvent.click(pin);
  expect(screen.getByText("Next breakpoint")).toHaveProperty("disabled", false);
  fireEvent.click(screen.getByLabelText("Close debugger"));
  expect(document.activeElement).toBe(toggle);
  expect(screen.queryByText("Breakpoints")).toBeNull();
  fireEvent.click(screen.getByText("Run calculation"));
  await screen.findByRole("table");
  fireEvent.click(toggle);
  fireEvent.click(screen.getByText("Next breakpoint"));
  expect(screen.getByRole("status").textContent).toContain(
    "Breakpoint hit · Step 2",
  );
});

it("respects table breakpoints and cancels active timers when the user selects a step", async () => {
  render(<App />);
  await screen.findByRole("table");
  fireEvent.click(screen.getByText("Debugger"));
  const pin = screen.getByLabelText("Breakpoint at step 2");
  fireEvent.click(pin);
  expect(screen.getByRole("slider")).toHaveProperty("value", "1");
  expect(pin.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByText("Continue"));
  fireEvent.click(screen.getByLabelText("Show step 1"));
  expect(screen.getByRole("status").textContent).toContain("Paused");
  fireEvent.click(pin);
  expect(screen.getByText("Next breakpoint")).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByLabelText("Breakpoint at step 1"));
  fireEvent.click(screen.getByLabelText("Show step 2"));
  fireEvent.click(screen.getByText("Replay"));
  expect(screen.getByRole("status").textContent).toContain(
    "Breakpoint hit · Step 1",
  );
  fireEvent.click(screen.getByText("Reset"));
  await screen.findByRole("table");
  fireEvent.click(screen.getByText("Debugger"));
  expect(screen.queryByRole("checkbox")).toBeNull();
});

it("keeps the source and breakpoints intact after an invalid branch, retry and reset", async () => {
  render(<App />);
  await screen.findByRole("table");
  fireEvent.click(screen.getByText("Debugger"));
  fireEvent.click(screen.getByLabelText("Breakpoint at step 2"));
  fireEvent.click(screen.getByText("Next breakpoint"));
  fireEvent.click(screen.getByText("Branch from step 2"));
  const lower = screen.getByLabelText("Branch Lower bound (a)");
  expect(lower).toHaveProperty("value", "1.5");
  fireEvent.change(lower, { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
  await screen.findByText("Use a < b");
  expect(screen.queryByLabelText("Saved branches")).toBeNull();
  expect(screen.getByLabelText("Iteration")).toHaveProperty("value", "2");
  expect(
    screen.getByLabelText("Breakpoint at step 2").getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.change(lower, { target: { value: "1.4" } });
  fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
  await screen.findByText("Run comparison");
  expect(
    screen.getByRole("spinbutton", { name: "Lower bound (a)" }),
  ).toHaveProperty("value", "1");
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  vi.stubGlobal("confirm", confirm);
  fireEvent.click(screen.getByText("Reset"));
  expect(confirm).toHaveBeenCalledWith(
    expect.stringContaining("1 saved branch"),
  );
  expect(screen.getByLabelText("Iteration")).toHaveProperty("value", "2");
  expect(
    screen.getByLabelText("Breakpoint at step 2").getAttribute("aria-pressed"),
  ).toBe("true");
  expect(screen.getByLabelText("Saved branches")).toBeTruthy();
  const canLeave = () =>
    window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
  expect(canLeave()).toBe(false);
  fireEvent.click(screen.getByText("Reset"));
  await screen.findByRole("table");
  expect(screen.queryByLabelText("Saved branches")).toBeNull();
  expect(canLeave()).toBe(true);
});

it("ignores a late response after changing branch settings", async () => {
  render(<App />);
  await screen.findByRole("table");
  fireEvent.click(screen.getByText("Branch from step 1"));
  let resolve!: (r: Response) => void;
  const late = new Promise<Response>((done) => {
    resolve = done;
  });
  vi.mocked(fetch).mockReturnValueOnce(late);
  fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
  fireEvent.change(screen.getByLabelText("Branch Max iterations"), {
    target: { value: "5" },
  });
  resolve(Response.json(trace));
  await late;
  fireEvent.click(screen.getByRole("button", { name: "Run branch" }));
  await screen.findByText("Run comparison");
  expect(
    screen.getByLabelText("Saved branches").querySelectorAll("option"),
  ).toHaveLength(2);
});
