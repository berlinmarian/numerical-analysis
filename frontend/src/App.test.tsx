// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";

const trace = {
  status: "Iteration limit",
  steps: [
    { a: 1, b: 2, x: 1.5, fx: -1.625, bound: 0.5 },
    { a: 1.5, b: 2, x: 1.75, fx: -0.640625, bound: 0.25 },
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
