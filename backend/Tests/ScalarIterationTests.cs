using NumericalAnalysis;
using Xunit;

public class ScalarIterationTests
{
    private static FixedPointTrace Iterate(string g, double x = 2, int limit = 100) =>
        FixedPoint.Run(new(g, x, 1e-8, limit));

    [Fact]
    public void FixedPointRecordsMapResidualAndSlope()
    {
        var trace = Iterate("(x+2/x)/2");
        Assert.Equal("Converged", trace.Status);
        Assert.Equal(trace.Steps.Length, trace.Evaluations);
        Assert.Equal(new FixedPointStep(2, 1.5, 0.25, -0.5, 1.5), trace.Steps[0]);
        Assert.Equal(Math.Sqrt(2), trace.Steps[^1].X, 8);
        Assert.Null(trace.Steps[^1].Next);
        Assert.Equal("Exact fixed point", Iterate("abs(x)", 0).Status);
        Assert.Equal("Iteration limit", Iterate("cos(x)", 1, 1).Status);
    }

    [Fact]
    public void StopsOnCyclesAndBadProposals()
    {
        var trace = Iterate("2/x");
        Assert.Equal("Cycle detected", trace.Status);
        Assert.Equal(new double[] { 2, 1, 2 }, trace.Steps.Select(s => s.X));
        Assert.Equal("Range limit", Iterate("1e13").Status);
        var failed = Iterate("log(x)", 0.5);
        Assert.Equal("Domain error", failed.Status);
        Assert.Equal(2, failed.Evaluations);
        Assert.Null(failed.Steps[0].Next);
        Assert.Throws<ArgumentException>(() => Iterate("log(x)", 0));
    }

    private static RegulaTrace Run(string f, double a = 1, double b = 2, int limit = 100) =>
        RegulaFalsi.Run(new(f, a, b, 1e-8, limit));

    [Fact]
    public void FalsePositionPreservesSignsAndCountsStationaryEndpoint()
    {
        var trace = Run("x^3-x-2");
        Assert.Equal("Converged", trace.Status);
        Assert.Equal(4d / 3, trace.Steps[0].X, 14);
        Assert.Equal(trace.Steps.Length + 2, trace.Evaluations);
        Assert.Equal(1.5213797068045676, trace.Steps[^1].X, 8);
        foreach (var s in trace.Steps)
        {
            Assert.True(s.A < s.X && s.X < s.B);
            Assert.NotEqual(Math.Sign(s.Fa), Math.Sign(s.Fb));
            Assert.Equal(s.B - s.X, s.Bound);
        }
        var slow = Run("x^10-1", 0, 2, 8);
        Assert.Equal("Iteration limit", slow.Status);
        Assert.Equal(8, slow.Steps[^1].Retained);
    }

    [Fact]
    public void HandlesEndpointsOverflowAndInvalidBrackets()
    {
        Assert.Equal("Exact root", Run("1e308*x", -1, 1).Status);
        Assert.Equal("Endpoint root", Run("x-2").Status);
        Assert.Equal("Precision limit", Run("x^100-1", 0.5, 2).Status);
        Assert.Throws<ArgumentException>(() => Run("x^2+1"));
        Assert.Throws<ArgumentException>(() => Run("1/x", -1, 1));
    }
}
