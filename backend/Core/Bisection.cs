namespace NumericalAnalysis;

public record Experiment(string Function, double A, double B, double Tolerance, int Limit);
public record Step(double A, double B, double X, double Fx, double Bound, double Fa, double Fb);
public record Trace(string Status, Step[] Steps, int Evaluations);

public static class Bisection
{
    public static Trace Run(Experiment input, Func<double, double> function)
    {
        var (_, a, b, tolerance, limit) = input;
        if (!(a < b) || Math.Max(Math.Abs(a), Math.Abs(b)) > 1e12)
            throw new ArgumentException("Use a < b with both endpoints between −10¹² and 10¹².");
        if (!(tolerance > 0) || !double.IsFinite(tolerance) || limit is < 1 or > 500)
            throw new ArgumentException("Use a positive tolerance and 1 to 500 iterations.");

        var evaluations = 0;
        double Evaluate(double x)
        {
            evaluations++;
            var y = function(x);
            return double.IsFinite(y) ? y : throw new ArgumentException(
                FormattableString.Invariant($"f(x) is undefined or overflows at x = {x:G10}. Check the interval."));
        }

        var fa = Evaluate(a);
        var fb = Evaluate(b);
        if (fa == 0 || fb == 0)
            return new("Endpoint root", [new(a, b, fa == 0 ? a : b, 0, 0, fa, fb)], evaluations);
        if (Math.Sign(fa) == Math.Sign(fb))
            throw new ArgumentException(FormattableString.Invariant(
                $"f(a) = {fa:G6} and f(b) = {fb:G6} have the same sign. Choose endpoints with opposite signs."));

        var initialScale = Math.Max(Math.Abs(fa), Math.Abs(fb));
        List<Step> steps = [];
        for (var i = 0; i < limit; i++)
        {
            var x = a + (b - a) / 2;
            var fx = Evaluate(x);
            var bound = Math.Max(x - a, b - x);
            steps.Add(new(a, b, x, fx, fx == 0 ? 0 : bound, fa, fb));
            if (fx == 0) return new("Exact root", [.. steps], evaluations);
            if (bound <= tolerance)
            {
                // A shrinking bracket alone cannot exclude a pole.
                // Near a pole even the smaller endpoint residual can grow as the bracket shrinks.
                var suspect = Math.Abs(fx) > Math.Max(Math.Abs(fa), Math.Abs(fb))
                    || Math.Min(Math.Abs(fa), Math.Abs(fb)) / initialScale > 16;
                return new(suspect ? "Check continuity" : "Converged", [.. steps], evaluations);
            }
            if (x == a || x == b) return new("Precision limit", [.. steps], evaluations);
            if (Math.Sign(fx) == Math.Sign(fa)) (a, fa) = (x, fx);
            else (b, fb) = (x, fx);
        }
        return new("Iteration limit", [.. steps], evaluations);
    }
}
