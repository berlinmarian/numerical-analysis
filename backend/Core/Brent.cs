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

        // b is the best estimate, c brackets it, a is the preceding estimate.
        if (Math.Abs(fa) < Math.Abs(fb)) (a, b, fa, fb) = (b, a, fb, fa);
        var initialScale = Math.Abs(fa);
        var c = a;
        var fc = fa;
        var d = b - a;
        var e = d;
        const double epsilon = 2.220446049250313e-16;

        while (true)
        {
            if (Math.Abs(fc) < Math.Abs(fb))
                (a, b, c, fa, fb, fc) = (b, c, b, fb, fc, fb);
            var (lo, hi, flo, fhi) = b < c ? (b, c, fb, fc) : (c, b, fc, fb);
            var m = (c - b) / 2;
            // Brent–Dekker (ZEROIN). The tolerance controls the bracket width.
            var minimum = tolerance / 2 + 2 * epsilon * Math.Abs(b);
            if (Math.Abs(m) <= minimum || b + m == b || b + m == c)
            {
                if (steps.Count == 0 || steps[^1].X != b)
                    steps.Add(new(lo, hi, flo, fhi, b, fb, hi - lo, "Endpoint",
                        "Select the endpoint with the smaller absolute residual from the final bracket."));
                if (Math.Abs(m) > minimum) return Stop("Precision limit");
                return Stop(Math.Abs(fb) / initialScale > 16 ? "Check continuity" : "Converged");
            }
            if (steps.Count >= limit) return Stop("Iteration limit");

            var kind = "Bisection";
            var explanation = Math.Abs(e) < minimum ? "The previous movement is too small."
                : "The residual did not improve enough for interpolation.";
            if (Math.Abs(e) >= minimum && Math.Abs(fa) > Math.Abs(fb))
            {
                var s = fb / fa;
                var secant = a == c;
                double p, q;
                if (secant)
                {
                    p = 2 * m * s;
                    q = 1 - s;
                }
                else
                {
                    var t = fa / fc;
                    var r = fb / fc;
                    p = s * (2 * m * t * (t - r) - (b - a) * (r - 1));
                    q = (t - 1) * (r - 1) * (s - 1);
                }
                if (p > 0) q = -q;
                p = Math.Abs(p);
                var proposal = secant ? "Secant" : "IQI";
                if (2 * p < Math.Min(3 * m * q - Math.Abs(minimum * q), Math.Abs(e * q)))
                {
                    kind = proposal;
                    explanation = secant ? "Two values define a safe secant step."
                        : "Three values allow safe inverse quadratic interpolation.";
                    e = d;
                    d = p / q;
                }
                else explanation = $"{proposal} failed the bracket or step-size check.";
            }

            if (kind == "Bisection") d = e = m;
            var move = d;
            if (Math.Abs(d) <= minimum)
            {
                explanation = $"{kind} proposed a step below the minimum. Move toward the opposite endpoint.";
                kind = "Minimum step";
                move = Math.CopySign(minimum, m);
            }
            a = b;
            fa = fb;
            b += move;
            fb = Evaluate(b);
            if (Math.Sign(fb) == Math.Sign(fc))
            {
                c = a;
                fc = fa;
                d = e = b - a;
            }
            var bound = fb == 0 ? 0 : Math.Abs(c - b);
            steps.Add(new(lo, hi, flo, fhi, b, fb, bound, kind, explanation));
            if (fb == 0) return Stop("Exact root");
        }
    }
}
