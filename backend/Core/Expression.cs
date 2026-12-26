using System.Globalization;
using Function = System.Func<double, double>;

namespace NumericalAnalysis;

// A bounded grammar. Compile once per experiment, then evaluate the same tree for the trace and plot.
public sealed class Expression
{
    private readonly string source;
    private int index;

    private Expression(string source) => this.source = source.ToLowerInvariant();

    public static Function Parse(string? source)
    {
        if (string.IsNullOrWhiteSpace(source) || source.Length > 160)
            throw new ArgumentException("Enter a function of x with at most 160 characters.");

        var parser = new Expression(source);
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

    private Function Sum()
    {
        var result = Product();
        while (Current is '+' or '-')
        {
            var left = result;
            var op = source[index++];
            var right = Product();
            result = op == '+' ? x => left(x) + right(x) : x => left(x) - right(x);
        }
        return result;
    }

    private Function Product()
    {
        var result = Unary();
        while (Current is '*' or '/')
        {
            var left = result;
            var op = source[index++];
            var right = Unary();
            result = op == '*' ? x => left(x) * right(x) : x => left(x) / right(x);
        }
        return result;
    }

    private Function Unary()
    {
        if (Take('+')) return Unary();
        if (Take('-'))
        {
            var operand = Unary();
            return x => -operand(x);
        }
        var atom = Atom();
        if (!Take('^')) return atom;
        var power = Unary();
        return x => Math.Pow(atom(x), power(x));
    }

    private Function Parentheses()
    {
        if (!Take('(')) throw Error("Expected '('.");
        var inner = Sum();
        if (!Take(')')) throw Error("Expected ')'.");
        return inner;
    }

    private Function Atom()
    {
        if (Current == '(') return Parentheses();
        var start = index;
        if (char.IsAsciiLetter(Current))
        {
            while (index < source.Length && char.IsAsciiLetter(source[index])) index++;
            var name = source[start..index];
            if (name == "x") return x => x;
            if (name == "pi") return _ => Math.PI;
            if (name == "e") return _ => Math.E;
            Function operation = name switch
            {
                "sin" => Math.Sin, "cos" => Math.Cos, "tan" => Math.Tan,
                "ln" or "log" => Math.Log, "exp" => Math.Exp,
                "sqrt" => Math.Sqrt, "abs" => Math.Abs,
                _ => throw Error($"Unknown symbol '{name}'. See the method guide.")
            };
            var inner = Parentheses();
            return x => operation(inner(x));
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
        return _ => n;
    }

    private void Digits()
    {
        while (index < source.Length && char.IsAsciiDigit(source[index])) index++;
    }
}
