using NumericalAnalysis;
using Xunit;

public class BrentTests
{
    private static BrentTrace Run(string f, double a, double b, double tolerance = 1e-6, int limit = 100) =>
        Brent.Run(new(f, a, b, tolerance, limit));

    [Theory]
    [InlineData("x^2-2", 1, 2, 1.4142135623730951)]
    [InlineData("x^3-x-2", 1, 2, 1.5213797068045676)]
    [InlineData("cos(x)-x", 0, 1, 0.7390851332151607)]
    [InlineData("x^2-2", -2, -1, -1.4142135623730951)]
    [InlineData("1e-200*(x^2-2)", 1, 2, 1.4142135623730951)]
    public void RetainsTheBracketAndBoundsTheError(string f, double a, double b, double root)
    {
        var trace = Run(f, a, b);
        Assert.Contains(trace.Status, new[] { "Converged", "Exact root" });
        Assert.Equal(trace.Steps.Length + 2, trace.Evaluations);
        foreach (var step in trace.Steps)
        {
            Assert.Equal(a, step.A);
            Assert.Equal(b, step.B);
            Assert.True(a < step.X && step.X < b);
            Assert.NotEqual(Math.Sign(step.Fa), Math.Sign(step.Fb));
            Assert.True(Math.Abs(step.X - root) <= step.Bound + 1e-14);
            if (Math.Sign(step.Fx) == Math.Sign(step.Fa)) a = step.X;
            else b = step.X;
        }
        Assert.True(trace.Steps[^1].Bound <= 1e-6);
    }

    [Fact]
    public void RecordsInterpolationAndSafeguards()
    {
        var trace = Run("x^3-x-2", 1, 2);
        Assert.Equal("Secant", trace.Steps[0].Kind);
        Assert.Contains(trace.Steps, s => s.Kind == "IQI");
        var fallback = Run("x^10-1", 0, 2);
        Assert.Contains(fallback.Steps, s => s.Kind == "Bisection" && s.X == (s.A + s.B) / 2);
        Assert.Equal("Check continuity", Run("1/(x-1.3)", 1, 2).Status);
    }

    [Fact]
    public void SpecialCasesAndInputErrors()
    {
        Assert.Equal("Endpoint root", Run("x-2", 1, 2).Status);
        Assert.Equal("Exact root", Run("x-1", 0, 2, limit: 1).Status);
        Assert.Equal("Iteration limit", Run("x^2-2", 1, 2, limit: 1).Status);
        Assert.Throws<ArgumentException>(() => Run("x^2+1", -1, 1));
        Assert.Throws<ArgumentException>(() => Run("log(x)", -1, 2));
        Assert.Throws<ArgumentException>(() => Run("x", 1, 0));
        Assert.Throws<ArgumentException>(() => Run("x", -1, 1, 0));
    }
}
