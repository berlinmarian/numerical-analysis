namespace NumericalAnalysis;

public record RegulaStep(double A, double B, double Fa, double Fb, double X, double Fx,
    double Bound, int Retained, string Reason)
{
    public string Kind => "Regula Falsi";
}
public record RegulaTrace(string Status, RegulaStep[] Steps, int Evaluations);

public static class RegulaFalsi
{
    public static RegulaTrace Run(Experiment input)
    {
        var (expression, a, b, tolerance, limit) = input;
        if (!(a < b) || Math.Max(Math.Abs(a), Math.Abs(b)) > 1e12)
            throw new ArgumentException("Use a < b with both endpoints between −10¹² and 10¹².");
        if (!(tolerance > 0) || !double.IsFinite(tolerance) || limit is < 1 or > 500)
            throw new ArgumentException("Use a positive tolerance and 1 to 500 iterations.");

        var function = Expression.Parse(expression);
        var evaluations = 0;
        double Evaluate(double x)
        {
            evaluations++;
            var value = function(x);
            if (!double.IsFinite(value))
                throw new ArgumentException(FormattableString.Invariant($"f(x) is undefined or overflows at x = {x:G10}. Check continuity."));
            return value;
        }

        List<RegulaStep> steps = [];
        RegulaTrace Stop(string status) => new(status, [.. steps], evaluations);
        var fa = Evaluate(a);
        var fb = Evaluate(b);
        if (fa == 0 || fb == 0)
        {
            steps.Add(new(a, b, fa, fb, fa == 0 ? a : b, 0, 0, 0, "An endpoint is already a root."));
            return Stop("Endpoint root");
        }
        if (Math.Sign(fa) == Math.Sign(fb))
            throw new ArgumentException("Choose endpoints with opposite signs on a continuous interval.");

        var initialScale = Math.Max(Math.Abs(fa), Math.Abs(fb));
        var streak = 0;
        bool? previousLeft = null;
        for (var i = 0; i < limit; i++)
        {
            // Interpolate from the nearer endpoint using a ratio in [0,1].
            // This avoids overflow in both the cross products and fb - fa.
            var left = Math.Abs(fa) <= Math.Abs(fb);
            var ratio = Math.Abs(left ? fa / fb : fb / fa);
            var delta = (b - a) * (ratio / (1 + ratio));
            var x = left ? a + delta : b - delta;
            if (x == a || x == b)
            {
                steps.Add(new(a, b, fa, fb, x, x == a ? fa : fb, b - a, streak, "The intersection rounds to an existing endpoint."));
                return Stop("Precision limit");
            }
            var fx = Evaluate(x);
            if (fx == 0)
            {
                steps.Add(new(a, b, fa, fb, x, fx, 0, 0, "The secant intersects the axis at a root."));
                return Stop("Exact root");
            }

            var replaceLeft = Math.Sign(fx) == Math.Sign(fa);
            streak = previousLeft == replaceLeft ? streak + 1 : 1;
            previousLeft = replaceLeft;
            var bound = replaceLeft ? b - x : x - a;
            var reason = replaceLeft ? "Replace a. Keep b." : "Replace b. Keep a.";
            steps.Add(new(a, b, fa, fb, x, fx, bound, streak, reason));
            if (initialScale > tolerance && Math.Abs(fx) <= tolerance) return Stop("Converged");
            if (replaceLeft) (a, fa) = (x, fx);
            else (b, fb) = (x, fx);
            if (bound <= tolerance)
                return Stop(Math.Min(Math.Abs(fa), Math.Abs(fb)) / initialScale > 16 ? "Check continuity" : "Converged");
        }
        return Stop("Iteration limit");
    }
}
