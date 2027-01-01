namespace NumericalAnalysis;

public record SecantExperiment(string Function, double X0, double X1, double Tolerance, int Limit);
public record SecantStep(double? PreviousX, double? PreviousFx, double X, double Fx, double? Next);
public record SecantTrace(string Status, SecantStep[] Steps, int Evaluations);

public static class Secant
{
    public static SecantTrace Run(SecantExperiment input)
    {
        var (expression, previousX, x, tolerance, limit) = input;
        static bool Supported(double value) => double.IsFinite(value) && Math.Abs(value) <= 1e12;
        if (!Supported(previousX) || !Supported(x) || previousX == x)
            throw new ArgumentException("Use two distinct starting values between −10¹² and 10¹².");
        if (!(tolerance > 0) || !double.IsFinite(tolerance) || limit is < 1 or > 500)
            throw new ArgumentException("Use a positive tolerance and 1 to 500 iterations.");

        var evaluate = Expression.Parse(expression);
        var evaluations = 0;
        double Sample(double value)
        {
            evaluations++;
            return evaluate(value);
        }

        List<SecantStep> steps = [];
        HashSet<(double, double)> visited = [];
        SecantTrace Stop(string reason) => new(reason, [.. steps], evaluations);

        var previousFx = Sample(previousX);
        if (!double.IsFinite(previousFx))
            throw new ArgumentException("f(x₀) is undefined or overflows. Check the first starting value.");
        if (Math.Abs(previousFx) <= tolerance)
        {
            steps.Add(new(null, null, previousX, previousFx, null));
            return Stop(previousFx == 0 ? "Exact root" : "Converged");
        }
        var fx = Sample(x);
        if (!double.IsFinite(fx))
            throw new ArgumentException("f(x₁) is undefined or overflows. Check the second starting value.");

        // Step 1 is the starting pair. Only accepted intersections count as updates.
        while (true)
        {
            steps.Add(new(previousX, previousFx, x, fx, null));
            if (fx == 0) return Stop("Exact root");
            if (Math.Abs(fx) <= tolerance) return Stop("Converged");
            if (!visited.Add((previousX, x))) return Stop("Cycle detected");
            if (steps.Count > limit) return Stop("Iteration limit");
            if (fx == previousFx) return Stop("Zero denominator");

            // Scale opposite, very large values before subtraction. Anchor at the
            // smaller residual to avoid losing a small intercept to cancellation.
            var delta = fx - previousFx;
            var scale = double.IsFinite(delta) ? 1 : 0.5;
            var denominator = fx * scale - previousFx * scale;
            var next = Math.Abs(fx) <= Math.Abs(previousFx)
                ? x - (fx * scale / denominator) * (x - previousX)
                : previousX - (previousFx * scale / denominator) * (x - previousX);
            if (!Supported(next)) return Stop("Range limit");
            if (next == x || next == previousX) return Stop("Precision limit");
            var nextFx = Sample(next);
            if (!double.IsFinite(nextFx)) return Stop("Domain error");
            steps[^1] = steps[^1] with { Next = next };
            (previousX, previousFx, x, fx) = (x, fx, next, nextFx);
        }
    }
}
