using System.Globalization;
using Function = System.Func<(NumericalAnalysis.Dual X, NumericalAnalysis.Dual Y), NumericalAnalysis.Dual>;

namespace NumericalAnalysis;

// Build the evaluator and formula together so their precedence and grouping always agree.
public sealed class Expression
{
    private readonly string source;
    private int index;
    private bool allowY;

    private Expression(string source) => this.source = source.ToLowerInvariant();

    private record Term(Function Evaluate, string Latex);

    public static Func<double, double> Parse(string? source)
    {
        var evaluate = Compile(source).Evaluate;
        return x => evaluate((x, 0)).Value;
    }

    public static Func<double, Dual> Differentiate(string? source)
    {
        var evaluate = Compile(source).Evaluate;
        return x => evaluate((new Dual(x, 1), 0));
    }
    public static string ToLatex(string? source) => Compile(source).Latex;

    public static Func<Dual, Dual, Dual> ParseSystem(string? source)
    {
        var evaluate = Compile(source, true).Evaluate;
        return (x, y) => evaluate((x, y));
    }

    private static Term Compile(string? source, bool allowY = false)
    {
        if (string.IsNullOrWhiteSpace(source) || source.Length > 160)
            throw new ArgumentException("Enter a function of x with at most 160 characters.");

        var parser = new Expression(source) { allowY = allowY };
        var function = parser.Sum();
        if (parser.Current != '\0' || parser.index != source.Length)
            throw parser.Error("Expected an operator. Use * for multiplication.");
        return function;
    }

    private char Current
    {
        get
        {
            while (index < source.Length && char.IsWhiteSpace(source[index])) index++;
            return index < source.Length ? source[index] : '\0';
        }
    }

    private ArgumentException Error(string message) => new($"Position {index + 1}: {message}");

    private bool Take(char token)
    {
        if (Current != token) return false;
        index++;
        return true;
    }

    private Term Sum()
    {
        var result = Product();
        while (Current is '+' or '-')
        {
            var left = result;
            var op = source[index++];
            var right = Product();
            result = new(
                op == '+' ? x => left.Evaluate(x) + right.Evaluate(x) : x => left.Evaluate(x) - right.Evaluate(x),
                $"{left.Latex} {op} {right.Latex}");
        }
        return result;
    }

    private Term Product()
    {
        var result = Unary();
        while (Current is '*' or '/')
        {
            var left = result;
            var op = source[index++];
            var right = Unary();
            result = op == '*'
                ? new(x => left.Evaluate(x) * right.Evaluate(x), $@"{left.Latex} \cdot {right.Latex}")
                : new(x => left.Evaluate(x) / right.Evaluate(x), $@"\frac{{{left.Latex}}}{{{right.Latex}}}");
        }
        return result;
    }

    private Term Unary()
    {
        if (Take('+')) return Unary();
        if (Take('-'))
        {
            var operand = Unary();
            return new(x => -operand.Evaluate(x), "-" + operand.Latex);
        }
        var atom = Atom();
        if (!Take('^')) return atom;
        var power = Unary();
        return new(x => Dual.Pow(atom.Evaluate(x), power.Evaluate(x)), $"{{{atom.Latex}}}^{{{power.Latex}}}");
    }

    private Term Parentheses()
    {
        if (!Take('(')) throw Error("Expected '('.");
        var inner = Sum();
        if (!Take(')')) throw Error("Expected ')'.");
        return inner;
    }

    private Term Atom()
    {
        if (Current == '(')
        {
            var group = Parentheses();
            return new(group.Evaluate, $@"\left({group.Latex}\right)");
        }
        var start = index;
        if (char.IsAsciiLetter(Current))
        {
            while (index < source.Length && char.IsAsciiLetter(source[index])) index++;
            var name = source[start..index];
            if (name == "x") return new(x => x.X, "x");
            if (name == "y" && allowY) return new(x => x.Y, "y");
            if (name == "pi") return new(_ => Math.PI, @"\pi");
            if (name == "e") return new(_ => Math.E, "e");
            Func<Dual, Dual> operation = name switch
            {
                "sin" => Dual.Sin, "cos" => Dual.Cos, "tan" => Dual.Tan,
                "ln" or "log" => Dual.Log, "exp" => Dual.Exp,
                "sqrt" => Dual.Sqrt, "abs" => Dual.Abs,
                _ => throw Error($"Unknown symbol '{name}'. See the method guide.")
            };
            var inner = Parentheses();
            var latex = name switch
            {
                "sqrt" => $@"\sqrt{{{inner.Latex}}}",
                "abs" => $@"\left|{inner.Latex}\right|",
                _ => $@"\{name}\left({inner.Latex}\right)"
            };
            return new(x => operation(inner.Evaluate(x)), latex);
        }

        Digits();
        if (index < source.Length && source[index] == '.') { index++; Digits(); }
        if (index < source.Length && source[index] == 'e')
        {
            index++;
            if (index < source.Length && source[index] is '+' or '-') index++;
            Digits();
        }
        if (!double.TryParse(source[start..index], NumberStyles.Float, CultureInfo.InvariantCulture, out var n)
            || !double.IsFinite(n))
            throw Error("Expected a number, x or a function.");
        var parts = source[start..index].Split('e');
        var literal = parts.Length == 1 ? parts[0] : $@"\left({parts[0]} \times 10^{{{parts[1]}}}\right)";
        return new(_ => n, literal);
    }

    private void Digits()
    {
        while (index < source.Length && char.IsAsciiDigit(source[index])) index++;
    }
}
