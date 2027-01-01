namespace NumericalAnalysis;

// Fx is the signed residual g(x) - x used by the shared trace and branch tools.
public record FixedPointStep(double X, double Gx, double? Dgx, double Fx, double? Next);
public record FixedPointTrace(string Status, FixedPointStep[] Steps, int Evaluations);

public static class FixedPoint
{
    public static FixedPointTrace Run(NewtonExperiment input)
    {
        var (expression, x, tolerance, limit) = input;
        if (!double.IsFinite(x) || Math.Abs(x) > 1e12)
            throw new ArgumentException("Use a starting value between −10¹² and 10¹².");
        if (!(tolerance > 0) || !double.IsFinite(tolerance) || limit is < 1 or > 500)
            throw new ArgumentException("Use a positive tolerance and 1 to 500 iterations.");

        var evaluate = Expression.Differentiate(expression);
        List<FixedPointStep> steps = [];
        HashSet<double> visited = [];
        var evaluations = 0;
        FixedPointTrace Stop(string status) => new(status, [.. steps], evaluations);
        while (true)
        {
            var (gx, slope, _) = evaluate(x);
            evaluations++;
            if (!double.IsFinite(gx))
            {
                if (steps.Count == 0) throw new ArgumentException("g(x) is undefined or overflows at the starting value.");
                return Stop("Domain error");
            }
            if (steps.Count > 0) steps[^1] = steps[^1] with { Next = x };
            var residual = gx - x;
            steps.Add(new(x, gx, double.IsFinite(slope) ? slope : null, residual, null));
            if (residual == 0) return Stop("Exact fixed point");
            if (Math.Abs(residual) <= tolerance) return Stop("Converged");
            if (!visited.Add(x)) return Stop("Cycle detected");
            if (steps.Count > limit) return Stop("Iteration limit");
            if (Math.Abs(gx) > 1e12) return Stop("Range limit");
            x = gx;
        }
    }
}
