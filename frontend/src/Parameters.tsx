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
    method === "newton-raphson"
      ? ["x0", "tolerance", "limit"]
      : ["a", "b", "tolerance", "limit"];
  const wideBounds = Math.max(fields.a.length, fields.b.length) > 12;
  const fullWidth = {
    x0: true,
    a: wideBounds,
    b: wideBounds,
    tolerance: fields.tolerance.length > 12,
    limit: fields.tolerance.length > 12,
  };
  return inputs.map((k) => (
    <label key={k} className={fullWidth[k] ? "wide-parameter" : undefined}>
      {labels[k]}
      <input
        required
        type="number"
        aria-label={prefix + labels[k]}
        step={k === "limit" ? 1 : "any"}
        min={k === "limit" ? 1 : undefined}
        max={k === "limit" ? 500 : undefined}
        value={fields[k]}
        onChange={(e) => edit(k, e.target.value)}
      />
    </label>
  ));
}
