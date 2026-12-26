// @vitest-environment jsdom
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Optional integration test against the same development proxy as the browser.
const origin = import.meta.env.VITE_TEST_ORIGIN;
it.skipIf(!origin)(
  "loads real samples, rejects an invalid interval and runs again",
  async () => {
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
