namespace NumericalAnalysis;

public record DampedExperiment(string Function, double X0, double Tolerance, int Limit, double Damping = 0.25);
public record DampedStep(double X, double Fx, double? Dfx, double? Full, double? Alpha, double? Next);
public record DampedTrace(string Status, DampedStep[] Steps, int Evaluations);

public static class DampedNewton
{
    public static DampedTrace Run(DampedExperiment input)
    {
        var (expression, x, tolerance, limit, damping) = input;
        if (!double.IsFinite(x) || Math.Abs(x) > 1e12)
            throw new ArgumentException("Use a starting value between −10¹² and 10¹².");
        if (!(tolerance > 0) || !double.IsFinite(tolerance) || limit is < 1 or > 500)
            throw new ArgumentException("Use a positive tolerance and 1 to 500 iterations.");
        if (!(damping > 0 && damping <= 1))
            throw new ArgumentException("Use a damping factor greater than 0 and at most 1.");

        var evaluate = Expression.Differentiate(expression);
        var point = evaluate(x);
        if (!double.IsFinite(point.Value))
            throw new ArgumentException("f(x) is undefined or overflows at the starting value.");
        var evaluations = 1;
        List<DampedStep> steps = [];
        DampedTrace Stop(string status) => new(status, [.. steps], evaluations);

        HashSet<double> visited = [];
        while (true)
        {
            var (fx, slope, _) = point;
            var row = new DampedStep(x, fx, double.IsFinite(slope) ? slope : null, null, null, null);
            steps.Add(row);
            if (fx == 0) return Stop("Exact root");
            if (Math.Abs(fx) <= tolerance) return Stop("Converged");
            if (!visited.Add(x)) return Stop("Cycle detected");
            if (steps.Count > limit) return Stop("Iteration limit");
            if (row.Dfx is null) return Stop("Undefined slope");
            if (slope == 0) return Stop("Zero derivative");

            var full = x - fx / slope;
            var next = x - (damping * fx) / slope;
            steps[^1] = row with { Full = double.IsFinite(full) ? full : null, Alpha = damping };
            if (!double.IsFinite(next) || Math.Abs(next) > 1e12) return Stop("Range limit");
            if (next == x) return Stop("Precision limit");
            evaluations++;
            point = evaluate(next);
            if (!double.IsFinite(point.Value)) return Stop("Domain error");
            steps[^1] = steps[^1] with { Next = next };
            x = next;
        }
    }
}
