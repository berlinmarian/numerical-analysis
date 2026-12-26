export function logScale(
  width: number,
  height: number,
  count: number,
  values: number[],
  target?: number,
) {
  const zero = values.includes(0);
  const logs = values.filter((v) => v > 0).map((v) => Math.log10(v));
  if (target !== undefined) logs.push(Math.log10(target));
  const left = 55,
    right = width - 24,
    top = 53,
    bottom = height - 36;
  const logBottom = zero ? bottom - 29 : bottom;
  const low = logs.length ? Math.floor(Math.min(...logs)) : -1;
  const high = Math.max(low + 1, Math.ceil(Math.max(...logs)));
  const stride = Math.max(
    1,
    Math.ceil((high - low) / Math.max(1, Math.floor((logBottom - top) / 36))),
  );
  const levels: number[] = [];
  for (let p = high; p >= low; p -= stride) levels.push(p);
  const x = (i: number) =>
    count === 1
      ? (left + right) / 2
      : left + (i * (right - left)) / (count - 1);
  const yLog = (log: number) =>
    top + ((high - log) / (high - low)) * (logBottom - top);
  const y = (value: number) => (value === 0 ? bottom : yLog(Math.log10(value)));
  const pixelsPerStep = (right - left) / Math.max(1, count - 1);
  const spacing =
    [1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => n * pixelsPerStep >= 34) ??
    count;
  const ticks = [0];
  for (let i = spacing; i < count - 1; i += spacing) {
    if ((count - 1 - i) * pixelsPerStep >= 25) ticks.push(i);
  }
  if (count > 1) ticks.push(count - 1);
  return {
    left,
    right,
    top,
    bottom,
    logBottom,
    levels,
    ticks,
    zero,
    x,
    y,
    yLog,
  };
}

export function LogGrid({
  scale,
  first,
  label,
}: {
  scale: ReturnType<typeof logScale>;
  first: number;
  label: string;
}) {
  const { left, right, top, bottom, zero, levels, ticks, x, yLog } = scale;
  return (
    <>
      {levels.map((p) => (
        <g key={p}>
          <path stroke="#dae4ec" d={"M" + left + " " + yLog(p) + "H" + right} />
          <text textAnchor="end" x={left - 8} y={yLog(p) + 4}>
            1e{p}
          </text>
        </g>
      ))}
      {zero && (
        <g>
          <path stroke="#aabcc9" d={"M" + left + " " + bottom + "H" + right} />
          <text textAnchor="end" x={left - 8} y={bottom + 4}>
            0
          </text>
        </g>
      )}
      {ticks.map((i) => (
        <g key={i}>
          <path stroke="#e4ebf0" d={"M" + x(i) + " " + top + "V" + bottom} />
          <text x={x(i)} y={bottom + 17} textAnchor="middle">
            {first + i}
          </text>
        </g>
      ))}
      <text x={left - 10} y={bottom + 17} textAnchor="end">
        {label}
      </text>
    </>
  );
}
