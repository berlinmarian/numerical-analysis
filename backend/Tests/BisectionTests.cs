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

public class ExperimentTests
{
    [Theory]
    [InlineData("-x^2", "-{x}^{2}")]
    [InlineData("2^-2", "{2}^{-2}")]
    [InlineData("2^3^2", "{2}^{{3}^{2}}")]
    [InlineData("(-x)^2", @"{\left(-x\right)}^{2}")]
    [InlineData("cos(pi)/sqrt(x)", @"\frac{\cos\left(\pi\right)}{\sqrt{x}}")]
    [InlineData("1/2/x", @"\frac{\frac{1}{2}}{x}")]
    [InlineData("abs(-x)*1e-3", @"\left|-x\right| \cdot \left(1 \times 10^{-3}\right)")]
    public void PreviewFollowsExpressionGrammar(string source, string latex) =>
        Assert.Equal(latex, Expression.ToLatex(source));

    [Fact]
    public void StoredSignsExplainEachDecision()
    {
        var input = new Experiment("x^3 - 4*x + 1", 1, 2, 1e-6, 100);
        var f = Expression.Parse(input.Function);
        var trace = Bisection.Run(input, f);
        foreach (var (step, next) in trace.Steps.Zip(trace.Steps.Skip(1)))
        {
            Assert.Equal(f(step.A), step.Fa);
            Assert.Equal(f(step.B), step.Fb);
            var moveLower = Math.Sign(step.Fa) == Math.Sign(step.Fx);
            Assert.Equal(moveLower ? step.X : step.A, next.A);
            Assert.Equal(moveLower ? step.B : step.X, next.B);
        }
    }

    [Theory]
    [InlineData("1/(x-0.3)", 0, 1)]
    [InlineData("tan(x)", 1, 2)]
    public void WarnOnGrowingResidualsAcrossAPole(string source, double a, double b)
    {
        var trace = Bisection.Run(new(source, a, b, 1e-8, 100), Expression.Parse(source));
        Assert.Equal("Check continuity", trace.Status);
    }

    [Fact]
    public void AdjacentDoublesCannotBeBisected()
    {
        var right = Math.BitIncrement(1d);
        var trace = Bisection.Run(new("x", 1, right, double.Epsilon, 100), x => x == 1 ? -1 : 1);
        Assert.Equal("Precision limit", trace.Status);
        Assert.Equal(right - 1, Assert.Single(trace.Steps).Bound);
    }

    [Fact]
    public void TinyValuesDoNotUnderflowInSignCheck()
    {
        var input = new Experiment("1e-250*(x-0.25)", 0, 1, 1e-10, 50);
        var trace = Bisection.Run(input, Expression.Parse(input.Function));
        Assert.Equal("Exact root", trace.Status);
        Assert.Equal(0.25, trace.Steps[^1].X);
    }
}
