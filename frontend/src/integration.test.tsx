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
    expect(screen.queryByText("Root estimate")).toBeNull();
    expect(
      screen.getByRole("columnheader", { name: "Interval radius" }),
    ).toBeTruthy();
  },
);
