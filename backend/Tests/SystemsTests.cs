using NumericalAnalysis;
using Xunit;

public class SystemsTests
{
    private static readonly SystemInput Thesis = new("x^2+y^2-5", "exp(x)+y-1", 1, -1, 1e-8, 100);

    [Fact]
    public void ReproducesBothThesisExperiments()
    {
        var result = Systems.Run(Thesis);
        Assert.Equal(6, result.Newton.Steps.Count);
        Assert.Equal(8, result.Broyden.Steps.Count);
        Assert.Equal(new double[] { 2, -2, Math.E, 1 }, result.Newton.Steps[0].Matrix);
        foreach (var trace in new[] { result.Newton, result.Broyden })
        {
            Assert.Equal("Converged", trace.Status);
            Assert.Equal(1.083790491, trace.Steps[^1].X, 8);
            Assert.Equal(-1.955862513, trace.Steps[^1].Y, 8);
        }
        Assert.NotEmpty(result.First);
        Assert.NotEmpty(result.Second);
    }

    [Fact]
    public void HandlesSingularityAndInitialRoots()
    {
        var input = Thesis with { F = "x+y", G = "2*x+2*y+1", Identity = true };
        Assert.Equal("Singular Jacobian", Systems.Run(input).Newton.Status);
        Assert.Equal(new double[] { 1, 0, 0, 1 }, Systems.Run(input).Broyden.Steps[0].Matrix);
        Assert.Single(Systems.Run(input with { G = "x-1" }).Newton.Steps);
        Assert.Equal("Iteration limit", Systems.Run(Thesis with { Limit = 1 }).Newton.Status);
        Assert.Throws<ArgumentException>(() => Expression.Parse("x+y"));
        Assert.Throws<ArgumentException>(() => Systems.Run(Thesis with { F = "log(y)" }));
    }

    [Theory]
    [InlineData("x+y", "2*x+2*y+1", "zero second pivot", false)]
    [InlineData("x+y+1", "2*x+2*y+2", "zero second pivot", true)]
    [InlineData("y", "2*y", "zero first column", true)]
    [InlineData("1", "2", "zero matrix", false)]
    public void ExplainsTheFailedLinearSolve(string f, string g, string cause, bool consistent)
    {
        var trace = Systems.Run(Thesis with { F = f, G = g }).Newton;
        Assert.Equal(new SingularSolve(cause, consistent), trace.Failure);
    }

    [Fact]
    public void SamplesOnlyTheSelectedWindow()
    {
        var view = new SystemView("x-3", "y+2", 2.99, -2.01, 0.02);
        var lines = Systems.Sample(view);
        Assert.NotEmpty(lines.First);
        Assert.NotEmpty(lines.Second);
        Assert.All(lines.First, segment => Assert.Equal(0.5, segment[0], 9));
        Assert.Empty(Systems.Sample(view with { Left = 4 }).First);
        Assert.Throws<ArgumentException>(() => Systems.Sample(view with { Size = 0 }));
    }
}
