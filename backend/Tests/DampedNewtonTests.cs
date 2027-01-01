using NumericalAnalysis;
using Xunit;

public class DampedNewtonTests
{
    private static DampedTrace Run(string f, double x, double damping = 1, int limit = 100) =>
        DampedNewton.Run(new(f, x, 1e-6, limit, damping));

    [Fact]
    public void UsesTheSameFactorForEveryUpdate()
    {
        var trace = Run("log(x)", 10, 0.25);
        Assert.Contains(trace.Status, new[] { "Converged", "Exact root" });
        Assert.True(trace.Steps[0].Full < 0);
        Assert.Equal(0.25, trace.Steps[0].Alpha);
        Assert.Equal(trace.Steps.Length, trace.Evaluations);
        foreach (var (i, s) in trace.Steps[..^1].Index())
        {
            Assert.Equal(0.25, s.Alpha);
            Assert.Equal(s.X - s.Alpha * s.Fx / s.Dfx, s.Next);
            Assert.Equal(s.Next, trace.Steps[i+1].X);
            Assert.True(Math.Abs(trace.Steps[i+1].Fx) < Math.Abs(s.Fx));
        }
        Assert.InRange(trace.Steps[^1].X, 0.999998, 1.000002);
        Assert.Null(trace.Steps[^1].Next);
    }

    [Fact]
    public void DoesNotRetryOrRejectAnIncreasingResidual()
    {
        var domain = Run("log(x)", 10);
        Assert.Equal("Domain error", domain.Status);
        Assert.Equal(2, domain.Evaluations);
        var cycle = Run("x^3-2*x+2", 1);
        Assert.Equal("Cycle detected", cycle.Status);
        Assert.Equal(0, cycle.Steps[1].X);
        Assert.Equal(3, cycle.Evaluations);
    }

    [Fact]
    public void HonorsTheFactorAndTheLimit()
    {
        var trace = Run("x^2-2", 2, 0.5, 1);
        Assert.Equal("Iteration limit", trace.Status);
        Assert.Equal(1.5, trace.Steps[0].Full);
        Assert.Equal(1.75, trace.Steps[0].Next);
        Assert.Equal(2, trace.Evaluations);
        Assert.Equal("Exact root", Run("x-1", 2, limit: 1).Status);
        Assert.Equal("Range limit", Run("1e-25*x-1", 0).Status);
        Assert.Equal("Zero derivative", Run("x^2+1", 0).Status);
        Assert.Equal("Undefined slope", Run("abs(x)-1", 0).Status);
        Assert.Throws<ArgumentException>(() => Run("x", 1, 0));
        Assert.Throws<ArgumentException>(() => Run("x", 1, 1.1));
        Assert.Throws<ArgumentException>(() => Run("x", 1, double.NaN));
    }
}
