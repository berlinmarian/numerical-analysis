using NumericalAnalysis;
using Xunit;

public class SecantTests
{
    private static SecantTrace Run(string f, double x0, double x1, double tolerance = 1e-6, int limit = 100) =>
        Secant.Run(new(f, x0, x1, tolerance, limit));

    [Fact]
    public void EachIntersectionReusesTheLastEvaluation()
    {
        var trace = Run("x^2-2", 1, 2);
        Assert.Equal("Converged", trace.Status);
        Assert.Equal(4d / 3, trace.Steps[0].Next!.Value, 14);
        Assert.Equal(6, trace.Steps.Length);
        Assert.Equal(7, trace.Evaluations);
        foreach (var (i, s) in trace.Steps[..^1].Index())
        {
            var next = trace.Steps[i + 1];
            Assert.Equal(s.X, next.PreviousX);
            Assert.Equal(s.Fx, next.PreviousFx);
            Assert.Equal(s.Next, next.X);
            Assert.Equal(s.X - s.Fx * (s.X - s.PreviousX!.Value) / (s.Fx - s.PreviousFx!.Value), next.X, 13);
        }
        Assert.Null(trace.Steps[^1].Next);
        Assert.True(Math.Abs(trace.Steps[^1].Fx) <= 1e-6);
    }

    [Theory]
    [InlineData("x^2+1", -1, 1, "Zero denominator", 2)]
    [InlineData("x-1", 1, 2, "Exact root", 1)]
    [InlineData("x-1", 2, 1, "Exact root", 2)]
    [InlineData("x", 0.0000001, 1, "Converged", 1)]
    [InlineData("x", 1, 0.0000001, "Converged", 2)]
    [InlineData("log(x)", 4, 5, "Domain error", 3)]
    [InlineData("1e-14*x-1", 0, 1, "Range limit", 2)]
    [InlineData("1e20*(x-1)+1", 2, 1, "Precision limit", 2)]
    public void StopsWithoutAcceptingAnInvalidUpdate(string f, double x0, double x1, string status, int evaluations)
    {
        var trace = Run(f, x0, x1);
        Assert.Equal(status, trace.Status);
        Assert.Null(Assert.Single(trace.Steps).Next);
        Assert.Equal(evaluations, trace.Evaluations);
    }

    [Fact]
    public void ChecksTheLastAllowedUpdateAndHandlesLargeOppositeValues()
    {
        var limited = Run("x^2-2", 1, 2, limit: 1);
        Assert.Equal("Iteration limit", limited.Status);
        Assert.Equal(2, limited.Steps.Length);
        Assert.Equal("Exact root", Run("1e308*x", -1, 1, limit: 1).Status);
        Assert.Equal("Converged", Run("x^2-2", 3, 2).Status);
    }

    [Fact]
    public void InvalidInputs()
    {
        Assert.Throws<ArgumentException>(() => Run("x", 1, 1));
        Assert.Throws<ArgumentException>(() => Run("x", 1, double.NaN));
        Assert.Throws<ArgumentException>(() => Run("x", 1, 2, 0));
        Assert.Throws<ArgumentException>(() => Run("x", 1, 2, limit: 501));
        Assert.Throws<ArgumentException>(() => Run("log(x)", -1, 1));
        Assert.Throws<ArgumentException>(() => Run("log(x)", 2, -1));
    }

    [Fact]
    public void CountsSolverEvaluationsAcrossMethods()
    {
        Assert.Equal(2, Bisection.Run(new("x", 0, 1, 1e-6, 1), x => x).Evaluations);
        Assert.Equal(3, Bisection.Run(new("x", -1, 1, 1e-6, 1), x => x).Evaluations);
        Assert.Equal(2, NewtonRaphson.Run(new("log(x)", 10, 1e-6, 10)).Evaluations);
    }
}
