using NumericalAnalysis;
using Xunit;

public class BisectionTests
{
    private static Trace Solve(string f, double a, double b, double tolerance = 1e-6, int limit = 100)
        => Bisection.Run(new(f, a, b, tolerance, limit), Expression.Parse(f));

    [Fact]
    public void BracketContainsRootAndHalves()
    {
        var result = Solve("x^2-2", 1, 2);
        Assert.Equal("Converged", result.Status);
        Assert.Equal(20, result.Steps.Length);
        foreach (var (i, step) in result.Steps.Index())
        {
            Assert.InRange(Math.Sqrt(2), step.A, step.B);
            Assert.True(Math.Abs(step.X - Math.Sqrt(2)) <= step.Bound);
            Assert.Equal(Math.Pow(0.5, i + 1), step.Bound);
        }
    }

    [Theory]
    [InlineData("x-1", "Endpoint root", 1)]
    [InlineData("x-2", "Endpoint root", 2)]
    [InlineData("x-1.5", "Exact root", 1.5)]
    public void ExactSolution(string f, string status, double root)
    {
        var trace = Solve(f, 1, 2);
        Assert.Equal(status, trace.Status);
        Assert.Equal(root, Assert.Single(trace.Steps).X);
        Assert.Equal(0, trace.Steps[0].Bound);
    }

    [Theory]
    [InlineData("x", 1, 2)]
    [InlineData("x", 2, 1)]
    [InlineData("1/x", -1, 1)]
    [InlineData("log(x)", -1, 2)]
    public void InvalidBracket(string f, double a, double b) =>
        Assert.Throws<ArgumentException>(() => Solve(f, a, b));

    [Fact]
    public void LimitsDoNotReportSuccess()
    {
        Assert.Equal("Iteration limit", Solve("x^2-2", 1, 2, limit: 1).Status);
        Assert.Equal("Precision limit", Solve("x^2-2", 1, 2, 1e-30).Status);
        Assert.Throws<ArgumentException>(() => Solve("x", -1, 1, 0));
        Assert.Throws<ArgumentException>(() => Solve("x", -1, 1, limit: 501));
    }

    [Theory]
    [InlineData("-x^2 + 1e-2", -3.99)]
    [InlineData("2^3^2", 512)]
    [InlineData("sqrt(x^2) + cos(pi) + log(e)", 2)]
    [InlineData("2^-2", 0.25)]
    public void Precedence(string expression, double expected) =>
        Assert.Equal(expected, Expression.Parse(expression)(2), 10);

    [Theory]
    [InlineData("2x")]
    [InlineData("x;")]
    [InlineData("sin(")]
    [InlineData("x y")]
    [InlineData("unknown(x)")]
    public void RejectInvalidExpressions(string f) =>
        Assert.Throws<ArgumentException>(() => Expression.Parse(f));
}
