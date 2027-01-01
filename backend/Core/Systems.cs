namespace NumericalAnalysis;

public record SystemInput(string F, string G, double X0, double Y0, double Tolerance, int Limit, bool Identity = false);
public record SystemStep(double X, double Y, double F, double G, double Residual, double? StepNorm, double[]? Matrix);
public record SingularSolve(string Cause, bool Consistent);
public record SystemTrace(string Status, List<SystemStep> Steps, SingularSolve? Failure = null);
public record SystemView(string F, string G, double Left, double Bottom, double Size);
public record SystemContours(List<double[]> First, List<double[]> Second);
public record SystemResult(SystemTrace Newton, SystemTrace Broyden, double Left, double Bottom,
    double Size, List<double[]> First, List<double[]> Second);

public static class Systems
{
    public static SystemResult Run(SystemInput input)
    {
        if (!(input.Tolerance > 0) || !double.IsFinite(input.Tolerance) || input.Limit is < 1 or > 500)
            throw new ArgumentException("Use a positive tolerance and 1 to 500 iterations.");
        if (!InRange(input.X0, input.Y0)) throw new ArgumentException("Use finite coordinates within ±10¹².");
        var f = Expression.ParseSystem(input.F);
        var g = Expression.ParseSystem(input.G);
        var newton = Solve(false);
        var broyden = Solve(true);

        // Keep the main plot focused on the initial point and the converged roots.
        var points = new[] { newton, broyden }.Where(t => t.Status == "Converged")
            .Select(t => t.Steps[^1]).Append(newton.Steps[0]).ToArray();
        var xMin = points.Min(p => p.X);
        var yMin = points.Min(p => p.Y);
        var dx = points.Max(p => p.X) - xMin;
        var dy = points.Max(p => p.Y) - yMin;
        var size = Math.Max(4, 1.6 * Math.Max(dx, dy));
        var left = xMin + (dx - size) / 2;
        var bottom = yMin + (dy - size) / 2;
        return new(newton, broyden, left, bottom, size,
            Contour(f, left, bottom, size), Contour(g, left, bottom, size));

        SystemTrace Solve(bool approximate)
        {
            List<SystemStep> steps = [];
            SystemTrace Stop(string status) => new(status, steps);
            double x = input.X0, y = input.Y0;
            double? norm = null;
            double[] matrix = [1, 0, 0, 1];
            while (true)
            {
                var u = f(new Dual(x, 1), y);
                var v = g(new Dual(x, 1), y);
                var residual = double.Hypot(u.Value, v.Value);
                if (!double.IsFinite(residual))
                {
                    if (steps.Count == 0) throw new ArgumentException("Check both equations at the starting point.");
                    return Stop("Domain error");
                }
                if (!approximate || (steps.Count == 0 && !input.Identity))
                    matrix = [u.Derivative, f(x, new Dual(y, 1)).Derivative,
                              v.Derivative, g(x, new Dual(y, 1)).Derivative];

                if (approximate && steps.Count > 0)
                {
                    var prev = steps[^1];
                    double sx = x - prev.X, sy = y - prev.Y;
                    var denom = sx * sx + sy * sy;
                    // Direct Broyden update B + (ΔF − Bs)sᵀ / (sᵀs).
                    if (denom > 1e-16)
                    {
                        var r = (u.Value - prev.F - matrix[0] * sx - matrix[1] * sy) / denom;
                        var t = (v.Value - prev.G - matrix[2] * sx - matrix[3] * sy) / denom;
                        matrix = [matrix[0] + r * sx, matrix[1] + r * sy, matrix[2] + t * sx, matrix[3] + t * sy];
                    }
                    else matrix = [];
                }
                var valid = matrix.Length == 4 && matrix.All(double.IsFinite);
                steps.Add(new(x, y, u.Value, v.Value, residual, norm, valid ? matrix : null));
                if (residual <= input.Tolerance) return Stop("Converged");
                if (norm <= input.Tolerance) return Stop("Step tolerance");
                if (steps.Count > input.Limit) return Stop("Iteration limit");
                if (!valid) return Stop(matrix.Length == 0 ? "Update too small" : "Undefined Jacobian");

                // Partial pivoting for the two rows of J s = -F.
                double a = matrix[0], b = matrix[1], c = matrix[2], d = matrix[3];
                double h = -u.Value, k = -v.Value;
                if (Math.Abs(c) > Math.Abs(a)) (a, b, c, d, h, k) = (c, d, a, b, k, h);
                if (a == 0)
                {
                    // With no x coefficient, both rows constrain the same scalar Δy.
                    if (b == 0 && d == 0) return new("Singular Jacobian", steps, new("zero matrix", false));
                    var consistent = Math.Abs(b) >= Math.Abs(d) ? k == (d / b) * h : h == (b / d) * k;
                    return new("Singular Jacobian", steps, new("zero first column", consistent));
                }
                var pivot = d - (c / a) * b;
                if (pivot == 0)
                    return new("Singular Jacobian", steps, new("zero second pivot", k == (c / a) * h));
                var syNext = (k - (c / a) * h) / pivot;
                var sxNext = (h - b * syNext) / a;
                if (!InRange(x + sxNext, y + syNext)) return Stop("Range limit");
                if (x + sxNext == x && y + syNext == y) return Stop("Precision limit");
                norm = double.Hypot(sxNext, syNext);
                x += sxNext;
                y += syNext;
            }
        }

    }

    public static SystemContours Sample(SystemView view)
    {
        var (f, g, left, bottom, size) = view;
        if (!(size > 0 && size <= 1e15) || !(Math.Max(Math.Abs(left), Math.Abs(bottom)) <= 1e15)
            || left + size / 96 == left || bottom + size / 96 == bottom)
            throw new ArgumentException("Choose a wider plot window.");
        return new(Contour(Expression.ParseSystem(f), left, bottom, size),
                   Contour(Expression.ParseSystem(g), left, bottom, size));
    }

    private static List<double[]> Contour(Func<Dual, Dual, Dual> fn, double left, double bottom, double size)
    {
        // Split cells into triangles to resolve ambiguous four-edge crossings.
        const int n = 96;
        var grid = new double[n + 1, n + 1];
        List<double[]> lines = [];
        for (int i = 0; i <= n; i++)
            for (int j = 0; j <= n; j++)
                grid[i, j] = fn(left + i * size / n, bottom + j * size / n).Value;
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
            {
                Triangle((i, j), (i + 1, j), (i + 1, j + 1));
                Triangle((i, j), (i, j + 1), (i + 1, j + 1));
            }
        return lines;

        void Triangle((int x, int y) a, (int x, int y) b, (int x, int y) c)
        {
            double fa = grid[a.x, a.y], fb = grid[b.x, b.y], fc = grid[c.x, c.y];
            if (!double.IsFinite(fa) || !double.IsFinite(fb) || !double.IsFinite(fc)) return;
            if ((fa < 0) == (fb < 0) && (fa < 0) == (fc < 0)) return;
            if ((fa < 0) == (fb < 0)) (a, c, fa, fc) = (c, a, fc, fa);
            else if ((fa < 0) == (fc < 0)) (a, b, fa, fb) = (b, a, fb, fa);
            double t = fa / (fa - fb), u = fa / (fa - fc);
            lines.Add([(a.x+t*(b.x-a.x))/n, (a.y+t*(b.y-a.y))/n,
                       (a.x+u*(c.x-a.x))/n, (a.y+u*(c.y-a.y))/n]);
        }
    }

    private static bool InRange(double x, double y) => Math.Max(Math.Abs(x), Math.Abs(y)) <= 1e12;
}
