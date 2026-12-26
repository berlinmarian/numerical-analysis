namespace NumericalAnalysis;

// Forward-mode automatic differentiation. Track constant exponents separately
// because a variable exponent can have zero slope at a single point.
public readonly record struct Dual(double Value, double Derivative, bool Constant = false)
{
    public static implicit operator Dual(double value) => new(value, 0, true);
    public static Dual operator -(Dual a) => new(-a.Value, -a.Derivative, a.Constant);
    public static Dual operator +(Dual a, Dual b) =>
        new(a.Value + b.Value, a.Derivative + b.Derivative, a.Constant && b.Constant);
    public static Dual operator -(Dual a, Dual b) => a + (-b);
    public static Dual operator *(Dual a, Dual b) =>
        new(a.Value * b.Value, a.Derivative * b.Value + a.Value * b.Derivative, a.Constant && b.Constant);

    public static Dual operator /(Dual a, Dual b)
    {
        var value = a.Value / b.Value;
        return new(value, (a.Derivative - value * b.Derivative) / b.Value, a.Constant && b.Constant);
    }

    public static Dual Pow(Dual a, Dual b)
    {
        var value = Math.Pow(a.Value, b.Value);
        if (b.Constant)
        {
            if (a.Constant || b.Value == 0) return value;
            return new(value, b.Value * Math.Pow(a.Value, b.Value - 1) * a.Derivative);
        }
        if (a.Constant && a.Value == 0 && b.Value > 0) return 0;
        return new(value, value * (b.Derivative * Math.Log(a.Value) + b.Value * a.Derivative / a.Value));
    }

    private Dual Chain(double value, double slope) =>
        new(value, Constant ? 0 : slope * Derivative, Constant);

    public static Dual Sin(Dual x) => x.Chain(Math.Sin(x.Value), Math.Cos(x.Value));
    public static Dual Cos(Dual x) => x.Chain(Math.Cos(x.Value), -Math.Sin(x.Value));
    public static Dual Tan(Dual x)
    {
        var y = Math.Tan(x.Value);
        return x.Chain(y, 1 + y * y);
    }
    public static Dual Log(Dual x) => x.Chain(Math.Log(x.Value), 1 / x.Value);
    public static Dual Exp(Dual x)
    {
        var y = Math.Exp(x.Value);
        return x.Chain(y, y);
    }
    public static Dual Sqrt(Dual x)
    {
        var y = Math.Sqrt(x.Value);
        return x.Chain(y, 0.5 / y);
    }
    public static Dual Abs(Dual x) =>
        x.Chain(Math.Abs(x.Value), x.Value > 0 ? 1 : x.Value < 0 ? -1 : double.NaN);
}
