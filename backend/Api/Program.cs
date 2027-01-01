using System.Threading.RateLimiting;
using NumericalAnalysis;

var webRoot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
var index = Path.Combine(webRoot, "index.html");
var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    WebRootPath = File.Exists(index) ? webRoot : null
});
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 4096);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = (context, cancellation) => new ValueTask(
        context.HttpContext.Response.WriteAsJsonAsync(
            new { error = "Too many requests. Wait a few seconds and try again." }, cancellation));
    options.AddPolicy("calculations", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 120,
            Window = TimeSpan.FromSeconds(10)
        }));
});
var app = builder.Build();

if (File.Exists(index))
{
    app.UseStaticFiles();
    app.MapGet("/", () => Results.File(index, "text/html"));
    foreach (var slug in new[] { "bisection", "brent", "damped-newton", "fixed-point", "newton-raphson", "regula-falsi", "secant", "newton-system", "broyden" })
        app.MapGet("/methods/" + slug, () => Results.File(index, "text/html"));
}
app.UseRouting();
app.UseRateLimiter();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
var api = app.MapGroup("/api").RequireRateLimiting("calculations");

IResult Solve<T>(Func<T> solve)
{
    try
    {
        return Results.Ok(solve());
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
}

api.MapPost("/bisection", (Experiment input) =>
    Solve(() => Bisection.Run(input, Expression.Parse(input.Function))));
api.MapPost("/brent", (Experiment input) => Solve(() => Brent.Run(input)));
api.MapPost("/damped-newton", (DampedExperiment input) => Solve(() => DampedNewton.Run(input)));
api.MapPost("/fixed-point", (NewtonExperiment input) => Solve(() => FixedPoint.Run(input)));
api.MapPost("/regula-falsi", (Experiment input) => Solve(() => RegulaFalsi.Run(input)));
api.MapPost("/newton-raphson", (NewtonExperiment input) => Solve(() => NewtonRaphson.Run(input)));
api.MapPost("/secant", (SecantExperiment input) => Solve(() => Secant.Run(input)));

api.MapPost("/systems/contours", (SystemView view) => Solve(() => Systems.Sample(view)));
api.MapPost("/systems", (SystemInput input) => Solve(() => Systems.Run(input)));

api.MapPost("/preview", (Preview input) =>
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

api.MapPost("/plot", (Plot input) =>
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
