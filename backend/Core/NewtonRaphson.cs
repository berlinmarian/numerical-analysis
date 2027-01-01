namespace NumericalAnalysis;

public record NewtonExperiment(string Function, double X0, double Tolerance, int Limit);
public record NewtonStep(double X, double Fx, double? Dfx, double? Next);
public record NewtonTrace(string Status, NewtonStep[] Steps, int Evaluations);

public static class NewtonRaphson
{
    public static NewtonTrace Run(NewtonExperiment input)
    {
        var (expression, x, tolerance, limit) = input;
        if (!double.IsFinite(x) || Math.Abs(x) > 1e12)
            throw new ArgumentException("Use a starting value between −10¹² and 10¹².");
        if (!(tolerance > 0) || !double.IsFinite(tolerance) || limit is < 1 or > 500)
            throw new ArgumentException("Use a positive tolerance and 1 to 500 iterations.");

        var evaluate = Expression.Differentiate(expression);
        List<NewtonStep> steps = [];
        HashSet<double> visited = [];
        var evaluations = 1;
        NewtonTrace Stop(string reason) => new(reason, [.. steps], evaluations);

        // Each row represents an evaluated point, including the initial and final points.
        var point = evaluate(x);
        if (!double.IsFinite(point.Value))
            throw new ArgumentException("f(x) is undefined or overflows at the starting value.");
        while (true)
        {
            var (fx, slope, _) = point;
            var step = new NewtonStep(x, fx, double.IsFinite(slope) ? slope : null, null);
            steps.Add(step);
            if (fx == 0) return Stop("Exact root");
            if (Math.Abs(fx) <= tolerance) return Stop("Converged");
            if (!visited.Add(x)) return Stop("Cycle detected");
            if (steps.Count > limit) return Stop("Iteration limit");
            if (step.Dfx is null) return Stop("Undefined slope");
            if (slope == 0) return Stop("Zero derivative");

            var next = x - fx / slope;
            if (!double.IsFinite(next) || Math.Abs(next) > 1e12) return Stop("Range limit");
            if (next == x) return Stop("Precision limit");
            evaluations++;
            point = evaluate(next);
            if (!double.IsFinite(point.Value)) return Stop("Domain error");
            steps[^1] = step with { Next = next };
            x = next;
        }
    }
}
