import { useEffect, useMemo, useState } from "react";
import {
  stopsFor,
  variables,
  type Breakpoint,
  type Values,
} from "./breakpoints";
import type { Calculation } from "./model";

export function usePlayback(trace: Calculation | undefined, tolerance: number) {
  const frames = useMemo(
    () => trace?.steps.map((_, i) => variables(trace, i, tolerance)) ?? [],
    [trace, tolerance],
  );
  return useFramePlayback(frames);
}

export function useFramePlayback(
  frames: Values[],
  initialStep = 0,
  initialRules: Breakpoint[] = [],
) {
  const [index, setIndex] = useState(initialStep);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState<Breakpoint[]>(initialRules);
  const breakpoints = useMemo(
    () =>
      rules.map((rule) => ({
        ...rule,
        stops: stopsFor(rule.condition, frames),
      })),
    [rules, frames],
  );
  const stops = useMemo(
    () =>
      new Set(
        open
          ? breakpoints.flatMap((rule) => (rule.enabled ? rule.stops : []))
          : [],
      ),
    [open, breakpoints],
  );
  const last = frames.length - 1;

  function select(i: number) {
    setPlaying(false);
    setIndex(i);
  }
  function togglePlay() {
    if (playing || last < 1) return setPlaying(false);
    if (index === last) {
      setIndex(0);
      if (stops.has(0)) return;
    }
    setPlaying(true);
  }

  useEffect(() => {
    if (!playing || index >= last) return;
    const timer = setTimeout(() => {
      const next = index + 1;
      setIndex(next);
      if (stops.has(next) || next === last) setPlaying(false);
    }, 650);
    return () => clearTimeout(timer);
  }, [index, last, playing, stops]);

  function updateRules(next: Breakpoint[]) {
    setPlaying(false);
    setRules(next);
  }
  function toggleStep(i: number) {
    const condition = "step == " + frames[i].step;
    const existing = rules.find((rule) => rule.condition === condition);
    const rest = rules.filter((rule) => rule !== existing);
    updateRules(
      existing?.enabled ? rest : [...rest, { condition, enabled: true }],
    );
  }
  function toggleDebugger() {
    setPlaying(false);
    setOpen(!open);
  }
  function reset() {
    select(0);
    setOpen(false);
    setRules([]);
  }
  return {
    index,
    playing,
    select,
    togglePlay,
    open,
    toggleDebugger,
    rules,
    updateRules,
    toggleStep,
    breakpoints,
    stops,
    frames,
    reset,
  };
}

export type Playback = ReturnType<typeof usePlayback>;
