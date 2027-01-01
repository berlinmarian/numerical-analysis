import { useEffect, useRef, useState } from "react";
import {
  Bug,
  Circle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StepForward,
  X,
} from "lucide-react";
import { parseCondition, variablesFor, type Breakpoint } from "./breakpoints";
import type { Playback } from "./usePlayback";

function BreakpointEditor({ playback }: { playback: Playback }) {
  const { rules, updateRules, breakpoints, index, select, frames } = playback;
  const system = "residual" in frames[0];
  const newton = "dfx" in frames[0];
  const secant = "xprev" in frames[0];
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => setError(""), [rules]);
  function add() {
    const condition = draft.trim().toLowerCase();
    if (!parseCondition(condition, variablesFor(frames[0]))) {
      setError(
        system
          ? "Enter one comparison, for example residual < 0.01."
          : "Enter one comparison, for example step == 4 or abs(fx) < 0.01.",
      );
      return;
    }
    const normalized = condition.replace(/\s/g, "");
    if (
      rules.some((rule) => rule.condition.replace(/\s/g, "") === normalized)
    ) {
      setError("This breakpoint is already in the list.");
      return;
    }
    const canonical = condition.replace(/\s*(==|!=|<=|>=|<|>)\s*/, " $1 ");
    updateRules([...rules, { condition: canonical, enabled: true }]);
    setError("");
    setDraft("");
  }
  function toggle(rule: Breakpoint) {
    updateRules(
      rules.map((r) =>
        r.condition === rule.condition ? { ...r, enabled: !r.enabled } : r,
      ),
    );
  }
  return (
    <div className="breakpoints">
      <div className="debug-subhead">
        <h3>Breakpoints</h3>
        {rules.length > 0 && (
          <button onClick={() => updateRules([])}>Clear all</button>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          ref={field}
          aria-label="Breakpoint condition"
          placeholder="step == 4"
          value={draft}
          spellCheck={false}
          autoComplete="off"
          maxLength={96}
          aria-invalid={!!error}
          aria-describedby="condition-help"
          onChange={(e) => {
            setDraft(e.target.value);
            setError("");
          }}
        />
        <button
          className="run"
          disabled={!draft.trim()}
          aria-label="Add breakpoint"
        >
          <Plus />
          Add
        </button>
      </form>
      {error && <div role="alert">{error}</div>}
      <div className="presets">
        {(system
          ? [
              "step == 2",
              "residual <= tolerance",
              "residual > prev.residual",
              "abs(det) < 1e-6",
              "norm < 0.01",
            ]
          : [
              "step == 4",
              ...("gx" in frames[0]
                ? ["abs(dgx) >= 1", "abs(fx) <= tolerance"]
                : []),
              ...("held" in frames[0] ? ["held >= 5"] : []),
              ...("bisected" in frames[0] ? ["bisected == 1", "iqi == 1"] : []),
              ...("alpha" in frames[0] ? ["alpha < 1", "backtracks > 0"] : []),
              newton ? "abs(dfx) < 0.0001" : "abs(fx) < 0.01",
              ...(newton ? ["abs(dx) > 10"] : secant ? ["abs(dx) < 0.01"] : []),
              "abs(fx) > abs(prev.fx)",
            ]
        ).map((example) => (
          <button
            key={example}
            onClick={() => {
              setDraft(example);
              setError("");
              field.current?.focus();
            }}
          >
            {example}
          </button>
        ))}
      </div>
      <p id="condition-help">
        Playback pauses when a condition becomes true. Use a variable, a
        comparison and a number or variable. Prefix a variable with{" "}
        <code>prev.</code> for the previous step.{" "}
        {system &&
          "Step 0 is the start. dx, dy and norm describe the incoming step. det and m11 through m22 refer to the displayed matrix."}
        {"gx" in frames[0] && "Here fx = g(x) − x and dgx is the slope of g."}
        {"held" in frames[0] &&
          "Held counts consecutive steps keeping the same endpoint."}
        {secant &&
          "Use xprev and fprev for the first point of this pair. dx is x − xprev."}
        {newton &&
          "Use dfx for the slope and dx for the change from the previous x."}
      </p>
      {breakpoints.length > 0 && (
        <ul>
          {breakpoints.map((rule) => {
            const next = rule.stops.find((i) => i > index) ?? rule.stops[0];
            const active = rule.enabled && rule.stops.includes(index);
            return (
              <li key={rule.condition} className={active ? "matched" : ""}>
                <label>
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={() => toggle(rule)}
                  />
                  <code>{rule.condition}</code>
                </label>
                {rule.stops.length === 0 ? (
                  <span>No match</span>
                ) : (
                  <button
                    disabled={!rule.enabled}
                    title={
                      "Stops at steps " +
                      rule.stops.map((i) => frames[i].step).join(", ")
                    }
                    onClick={() => select(next)}
                  >
                    Step {frames[next].step} →
                  </button>
                )}
                <button
                  aria-label={"Remove " + rule.condition}
                  onClick={() =>
                    updateRules(
                      rules.filter((r) => r.condition !== rule.condition),
                    )
                  }
                >
                  <X />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function Debugger({
  playback,
  onClose,
}: {
  playback: Playback;
  onClose: () => void;
}) {
  const { index, playing, select, togglePlay, breakpoints, stops, frames } =
    playback;
  const current = frames[index],
    previous = frames[index - 1];
  const next = frames.findIndex((_, i) => i > index && stops.has(i));
  const hit = breakpoints.filter(
    (rule) => rule.enabled && rule.stops.includes(index),
  );
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  return (
    <section
      className="panel debugger"
      ref={panel}
      tabIndex={-1}
      id="debugger"
      aria-label="Numerical debugger"
    >
      <div className="bar">
        <h2>
          <Bug />
          Numerical debugger
        </h2>
        <div className="debug-actions">
          <button
            className="outline"
            disabled={!index && !playing}
            onClick={() => select(0)}
            title="Restart at the first step"
          >
            <RotateCcw />
            Restart
          </button>
          <button
            className="outline"
            disabled={next === -1}
            onClick={() => select(next)}
          >
            <StepForward />
            Next breakpoint
          </button>
          <button
            className="run"
            disabled={frames.length === 1}
            onClick={togglePlay}
          >
            {playing ? (
              <>
                <Pause />
                Pause
              </>
            ) : (
              <>
                <Play />
                {index === frames.length - 1 ? "Replay" : "Continue"}
              </>
            )}
          </button>
        </div>
        <button
          className="debug-close"
          aria-label="Close debugger"
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      <div className="debug-status" role="status">
        <Circle fill="currentColor" />
        {playing
          ? "Playing"
          : hit.length
            ? "Breakpoint hit"
            : index === frames.length - 1
              ? "Trace complete"
              : "Paused"}{" "}
        · Step {current.step}
        {!playing && hit.length > 0 && (
          <code>{hit.map((rule) => rule.condition).join(" · ")}</code>
        )}
      </div>
      <div className="debug-body">
        {frames.length === 1 ? (
          <p>
            This calculation has a single snapshot. There are no further steps
            to play.
          </p>
        ) : (
          <BreakpointEditor playback={playback} />
        )}
        <div className="watch">
          <div className="debug-subhead">
            <h3>Variables</h3>
            <span>Changed values in blue</span>
          </div>
          <dl>
            <div className="watch-heading">
              <dt>Name</dt>
              <dd>Previous</dd>
              <dd>Current</dd>
            </div>
            {variablesFor(current).map((name) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{previous?.[name] ?? "—"}</dd>
                <dd
                  className={
                    previous && previous[name] !== current[name]
                      ? "changed"
                      : ""
                  }
                >
                  {current[name] ?? "—"}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
