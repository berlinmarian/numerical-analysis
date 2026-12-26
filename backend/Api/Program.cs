using NumericalAnalysis;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 4096);
var app = builder.Build();

app.MapPost("/api/bisection", (Experiment input) =>
{
    try
    {
        var function = Expression.Parse(input.Function);
        var trace = Bisection.Run(input, function);
        return Results.Ok(trace);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
});

app.MapPost("/api/newton-raphson", (NewtonExperiment input) =>
{
    try
    {
        return Results.Ok(NewtonRaphson.Run(input));
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
});

app.MapPost("/api/preview", (Preview input) =>
{
    try
    {
        return Results.Ok(new { latex = Expression.ToLatex(input.Function) });
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
});

app.MapPost("/api/plot", (Plot input) =>
{
    if (!(input.Min < input.Max) || Math.Max(Math.Abs(input.Min), Math.Abs(input.Max)) > 1e15)
        return Results.BadRequest();
    try
    {
        var function = Expression.Parse(input.Function);
        var values = Enumerable.Range(0, 1001).Select(i =>
        {
            var y = function(input.Min + (input.Max - input.Min) * (i / 1000d));
            return double.IsFinite(y) ? (double?)y : null;
        });
        return Results.Ok(values);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
});

app.Run();

record Preview(string Function);
record Plot(string Function, double Min, double Max);
