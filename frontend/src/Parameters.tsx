import { labels, type Fields, type Method } from "./model";

type Key = keyof typeof labels;

export function Parameters({
  method,
  fields,
  edit,
  prefix = "",
}: {
  method: Method;
  fields: Fields;
  edit: (key: Key, value: string) => void;
  prefix?: string;
}) {
  const inputs: Key[] =
    method === "damped-newton"
      ? ["x0", "damping", "tolerance", "limit"]
      : method === "secant"
        ? ["x0", "x1", "tolerance", "limit"]
        : method === "newton-raphson" || method === "fixed-point"
          ? ["x0", "tolerance", "limit"]
          : ["a", "b", "tolerance", "limit"];
  const wideBounds = Math.max(fields.a.length, fields.b.length) > 12;
  const widePair = Math.max(fields.x0.length, fields.x1.length) > 12;
  const wideDamping = Math.max(fields.x0.length, fields.damping.length) > 12;
  const fullWidth = {
    x0:
      method === "damped-newton"
        ? wideDamping
        : method !== "secant" || widePair,
    damping: wideDamping,
    x1: widePair,
    a: wideBounds,
    b: wideBounds,
    tolerance: fields.tolerance.length > 12,
    limit: fields.tolerance.length > 12,
  };
  const name = (k: Key) =>
    method === "secant" && k === "x0" ? "First value (x₀)" : labels[k];
  return inputs.map((k) => (
    <label key={k} className={fullWidth[k] ? "wide-parameter" : undefined}>
      {name(k)}
      <input
        required
        type="number"
        aria-label={prefix + name(k)}
        step={k === "limit" ? 1 : "any"}
        min={k === "limit" ? 1 : k === "damping" ? 0 : undefined}
        max={k === "limit" ? 500 : k === "damping" ? 1 : undefined}
        value={fields[k]}
        onChange={(e) => edit(k, e.target.value)}
      />
    </label>
  ));
}
