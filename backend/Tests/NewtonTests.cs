using NumericalAnalysis;
using Xunit;

public class NewtonTests
{
    private static NewtonTrace Run(string f, double x, double epsilon = 1e-6, int limit = 100) =>
        NewtonRaphson.Run(new(f, x, epsilon, limit));

    [Fact]
    public void EachTangentPredictsNextPoint()
    {
        var trace = Run("x^2-2", 1);
        Assert.Equal("Converged", trace.Status);
        Assert.Equal(5, trace.Steps.Length);
        foreach (var (i, s) in trace.Steps[..^1].Index())
        {
            Assert.Equal(2 * s.X, s.Dfx);
            Assert.Equal(s.X - s.Fx / s.Dfx, s.Next);
            Assert.Equal(s.Next, trace.Steps[i+1].X);
            Assert.True(Math.Abs(s.Fx) > 1e-6);
        }
        var last = trace.Steps[^1];
        Assert.Equal(Math.Sqrt(2), last.X, 9);
        Assert.Null(last.Next);
        Assert.True(Math.Abs(last.Fx) <= 1e-6);
    }

    [Theory]
    [InlineData("x^2", 0, "Exact root")]
    [InlineData("x^2+1", 0, "Zero derivative")]
    [InlineData("abs(x)-1", 0, "Undefined slope")]
    [InlineData("sqrt(x)-1", 0, "Undefined slope")]
    [InlineData("x^3-2*x+2", 0, "Cycle detected")]
    [InlineData("log(x)", 10, "Domain error")]
    [InlineData("1e-14*x-1", 0, "Range limit")]
    [InlineData("1e20*(x-1)+1", 1, "Precision limit")]
    public void ReportsStopReason(string expression, double start, string status)
    {
        var trace = Run(expression, start);
        Assert.Equal(status, trace.Status);
        Assert.Null(trace.Steps[^1].Next);
        Assert.All(trace.Steps, step => Assert.True(step.Dfx is null || double.IsFinite(step.Dfx.Value)));
    }

    [Fact]
    public void LimitCountsUpdatesAndChecksFinalResidual()
    {
        var trace = Run("x^2-2", 1, limit: 1);
        Assert.Equal("Iteration limit", trace.Status);
        Assert.Equal(1.5, trace.Steps[1].X);
        Assert.Equal("Exact root", Run("x-1", 0, limit: 1).Status);
    }

    [Theory]
    [InlineData("sin(x^2)+cos(x)+tan(x)", 0.7)]
    [InlineData("x^x+2^x", 2)]
    [InlineData("abs(x)+x^3-2*x", -1)]
    [InlineData("sqrt(x)+log(x)+ln(x)+exp(-x)", 2)]
    [InlineData("x/(1+x^2)", -0.5)]
    public void SlopesAgreeWithCentralDifferences(string expression, double x)
    {
        var f = Expression.Parse(expression);
        var point = Expression.Differentiate(expression)(x);
        Assert.Equal(f(x), point.Value);
        Assert.Equal((f(x+1e-5) - f(x-1e-5)) / 2e-5, point.Derivative, 7);
    }

    [Fact]
    public void InvalidParameters()
    {
        Assert.Throws<ArgumentException>(() => Run("ln(x)", -1));
        Assert.Throws<ArgumentException>(() => Run("x", 1, 0));
        Assert.Throws<ArgumentException>(() => Run("x", 1, limit: 501));
        Assert.Throws<ArgumentException>(() => Run("x", double.NaN));
    }
}
