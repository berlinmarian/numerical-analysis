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
        // A uniformly tiny function gives no useful absolute residual test.
        bool SmallResidual(double value) => initialScale > tolerance && Math.Abs(value) <= tolerance;
        var c = a;
        var fc = fa;
        var d = b - a;
        var e = d;
        const double epsilon = 2.220446049250313e-16;

        for (var i = 0; i < limit; i++)
        {
            if (Math.Abs(fc) < Math.Abs(fb))
                (a, b, c, fa, fb, fc) = (b, c, b, fb, fc, fb);
            var (lo, hi, flo, fhi) = b < c ? (b, c, fb, fc) : (c, b, fc, fb);
            var m = (c - b) / 2;
            var midpoint = b + m;
            var minimum = tolerance + 2 * epsilon * Math.Abs(b);
            if (SmallResidual(fb) || hi - lo <= tolerance || midpoint == lo || midpoint == hi)
            {
                var reason = SmallResidual(fb) ? "The endpoint residual meets the tolerance."
                    : hi - lo <= tolerance ? "The bracket width meets the tolerance."
                    : "No floating-point number lies strictly between the endpoints.";
                steps.Add(new(lo, hi, flo, fhi, b, fb, hi - lo, "Endpoint", reason));
                return Stop(SmallResidual(fb) || hi - lo <= tolerance ? "Converged" : "Precision limit");
            }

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

            // A forced minimum step near the opposite endpoint can repeat forever.
            // Halve the bracket instead when there is less than one such step per half.
            if (kind != "Bisection" && Math.Abs(d) <= minimum)
            {
                if (Math.Abs(m) <= minimum)
                {
                    kind = "Bisection";
                    explanation = "A minimum step could repeat the previous endpoint.";
                }
                else
                {
                    explanation = $"{kind} proposed a step below the minimum. Move toward the opposite endpoint.";
                    kind = "Minimum step";
                    d = Math.CopySign(minimum, m);
                }
            }
            if (kind == "Bisection") d = e = m;
            a = b;
            fa = fb;
            b += d;
            fb = Evaluate(b);
            if (Math.Sign(fb) == Math.Sign(fc))
            {
                c = a;
                fc = fa;
                d = e = b - a;
            }
            var bound = fb == 0 ? 0 : Math.Abs(c - b);
            if (fb != 0 && SmallResidual(fb)) explanation += " The residual meets the tolerance.";
            steps.Add(new(lo, hi, flo, fhi, b, fb, bound, kind, explanation));
            if (fb == 0) return Stop("Exact root");
            if (SmallResidual(fb)) return Stop("Converged");
            if (bound <= tolerance)
                return Stop(Math.Min(Math.Abs(fb), Math.Abs(fc)) / initialScale > 16
                    ? "Check continuity" : "Converged");
        }
        return Stop("Iteration limit");
    }
}
