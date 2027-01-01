namespace NumericalAnalysis;

public record BrentStep(double A, double B, double Fa, double Fb, double X, double Fx,
    double Bound, string Kind, string Reason);
public record BrentTrace(string Status, BrentStep[] Steps, int Evaluations);

public static class Brent
{
    public static BrentTrace Run(Experiment input)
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
            return double.IsFinite(value) ? value : throw new ArgumentException(
                FormattableString.Invariant($"f(x) is undefined or overflows at x = {x:G10}. Check the interval."));
        }

        var fa = Evaluate(a);
        var fb = Evaluate(b);
        List<BrentStep> steps = [];
        BrentTrace Stop(string status) => new(status, [.. steps], evaluations);
        if (fa == 0 || fb == 0)
        {
            steps.Add(new(a, b, fa, fb, fa == 0 ? a : b, 0, 0, "Endpoint", "An endpoint is already a root."));
            return Stop("Endpoint root");
        }
        if (Math.Sign(fa) == Math.Sign(fb))
            throw new ArgumentException("Choose endpoints with opposite signs on a continuous interval.");

        // b is the better endpoint. The recorded bracket is always ordered left to right.
        void PreferBest()
        {
            if (Math.Abs(fa) < Math.Abs(fb)) (a, b, fa, fb) = (b, a, fb, fa);
        }
        PreferBest();
        var initialScale = Math.Abs(fa);
        var c = a;
        var fc = fa;
        var d = c;
        var bisected = true;
        for (var i = 0; i < limit; i++)
        {
            var (lo, hi, flo, fhi) = a < b ? (a, b, fa, fb) : (b, a, fb, fa);
            var midpoint = lo + (hi - lo) / 2;
            if (midpoint == lo || midpoint == hi)
            {
                steps.Add(new(lo, hi, flo, fhi, b, fb, hi - lo, "Endpoint",
                    "No floating-point number lies strictly between the endpoints."));
                return Stop(hi - lo <= tolerance ? "Converged" : "Precision limit");
            }

            var quadratic = fa != fc && fb != fc;
            // Evaluate the inverse interpolant at f = 0. A non-finite proposal fails the guard.
            var x = quadratic
                ? a * (fb / (fb - fa)) * (fc / (fc - fa))
                + b * (fa / (fa - fb)) * (fc / (fc - fb))
                + c * (fa / (fa - fc)) * (fb / (fb - fc))
                : b - (fb / (fb - fa)) * (b - a);
            var kind = quadratic ? "IQI" : "Secant";
            var reason = quadratic
                ? "Three distinct function values allow inverse quadratic interpolation."
                : "Two distinct function values define a secant.";
            var guard = b + 0.75 * (a - b);
            var distance = bisected ? Math.Abs(b - c) : Math.Abs(c - d);
            var outside = !double.IsFinite(x) || x <= Math.Min(guard, b) || x >= Math.Max(guard, b);
            bisected = outside || Math.Abs(x - b) >= distance / 2 || distance < tolerance;
            if (bisected)
            {
                reason = outside ? $"{kind} left the safe part of the bracket."
                    : distance < tolerance ? "The previous movement is below the tolerance."
                    : $"{kind} did not reduce the step enough.";
                kind = "Bisection";
                x = midpoint;
            }

            var fx = Evaluate(x);
            (d, c, fc) = (c, b, fb);
            if (Math.Sign(fa) == Math.Sign(fx)) (a, fa) = (x, fx);
            else (b, fb) = (x, fx);
            var bound = fx == 0 ? 0 : Math.Abs(b - a);
            steps.Add(new(lo, hi, flo, fhi, x, fx, bound, kind, reason));
            if (fx == 0) return Stop("Exact root");
            PreferBest();
            if (bound <= tolerance)
                return Stop(Math.Abs(fb) / initialScale > 16 ? "Check continuity" : "Converged");
        }
        return Stop("Iteration limit");
    }
}
