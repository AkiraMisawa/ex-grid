using System.Globalization;
using System.Text;

namespace ExPivot.Engine;

/// <summary>
/// Whether an Item's label passes a Label Filter (ADR-0641). The label is the one the report shows;
/// the engine judges it and a Pivot Source never does, so two sources cannot read "contains" two
/// ways. Case is ignored as two Items' texts are told apart (OrdinalIgnoreCase) for the wildcard
/// comparisons, and as labels are ordered (the culture's collation) for the ordering ones.
/// </summary>
internal static class PivotLabelFilters
{
    // One piece of a wildcard pattern: a rune to match, any one rune, or any run of them.
    private readonly record struct Piece(char Kind, Rune Rune);

    private static readonly Piece Run = new('*', default);
    private static readonly Piece One = new('?', default);

    /// <summary>Whether an Item passes <paramref name="filter"/> under <paramref name="culture"/>,
    /// the report's.</summary>
    /// <param name="filter">The filter.</param>
    /// <param name="label">The label the report shows.</param>
    /// <param name="isBlank">Whether the Item is <c>(blank)</c>, which passes no comparison but a negation.</param>
    /// <param name="number">The number a number Item's label shows; null for any other Item.</param>
    /// <param name="culture">The report's culture.</param>
    public static bool Passes(PivotLabelFilter filter, string label, bool isBlank, double? number, CultureInfo culture)
    {
        var value = filter.Value;
        switch (filter.Comparison)
        {
            case PivotLabelComparison.Equals: return !isBlank && Wildcard(value, false, false, label);
            case PivotLabelComparison.DoesNotEqual: return isBlank || !Wildcard(value, false, false, label);
            case PivotLabelComparison.BeginsWith: return !isBlank && Wildcard(value, false, true, label);
            case PivotLabelComparison.DoesNotBeginWith: return isBlank || !Wildcard(value, false, true, label);
            case PivotLabelComparison.EndsWith: return !isBlank && Wildcard(value, true, false, label);
            case PivotLabelComparison.DoesNotEndWith: return isBlank || !Wildcard(value, true, false, label);
            case PivotLabelComparison.Contains: return !isBlank && Wildcard(value, true, true, label);
            case PivotLabelComparison.DoesNotContain: return isBlank || !Wildcard(value, true, true, label);
            case PivotLabelComparison.GreaterThan: return !isBlank && Order(label, number, value, culture) > 0;
            case PivotLabelComparison.GreaterThanOrEqual: return !isBlank && Order(label, number, value, culture) >= 0;
            case PivotLabelComparison.LessThan: return !isBlank && Order(label, number, value, culture) < 0;
            case PivotLabelComparison.LessThanOrEqual: return !isBlank && Order(label, number, value, culture) <= 0;
            case PivotLabelComparison.Between:
            case PivotLabelComparison.NotBetween:
                var upper = filter.Value2 ?? throw new InvalidOperationException("A Label Filter that is a between has two operands.");
                var within = !isBlank && Order(label, number, value, culture) >= 0 && Order(label, number, upper, culture) <= 0;
                return filter.Comparison == PivotLabelComparison.Between ? within : !within;
            default:
                throw new ArgumentOutOfRangeException(nameof(filter), filter.Comparison, "Unknown Label Filter comparison.");
        }
    }

    // The operand as pieces: ? is any one character, * any run, and ~ before ?, * or ~ takes it
    // literally; a ~ before anything else, or at the end, is itself.
    private static List<Piece> Pieces(string operand)
    {
        var runes = operand.EnumerateRunes().ToArray();
        var result = new List<Piece>(runes.Length);
        for (var i = 0; i < runes.Length; i++)
        {
            var rune = runes[i];
            var next = i + 1 < runes.Length ? runes[i + 1].Value : -1;
            if (rune.Value == '~' && (next == '?' || next == '*' || next == '~'))
            {
                result.Add(new Piece('=', runes[i + 1]));
                i++;
            }
            else if (rune.Value == '?')
                result.Add(One);
            else if (rune.Value == '*')
                result.Add(Run);
            else
                result.Add(new Piece('=', rune));
        }
        return result;
    }

    // Whether two runes are one under OrdinalIgnoreCase, as two Items' texts are told apart.
    private static bool Same(Rune a, Rune b)
        => a == b || string.Equals(a.ToString(), b.ToString(), StringComparison.OrdinalIgnoreCase);

    // Whether the whole text matches the pattern, by rune; a * backtracks to its last stand.
    private static bool Matches(List<Piece> pattern, Rune[] text)
    {
        var p = 0;
        var t = 0;
        var starAt = -1;
        var starText = 0;
        while (t < text.Length)
        {
            if (p < pattern.Count && (pattern[p].Kind == '?' || (pattern[p].Kind == '=' && Same(pattern[p].Rune, text[t]))))
            {
                p++;
                t++;
            }
            else if (p < pattern.Count && pattern[p].Kind == '*')
            {
                starAt = p;
                starText = t;
                p++;
            }
            else if (starAt >= 0)
            {
                p = starAt + 1;
                starText++;
                t = starText;
            }
            else
                return false;
        }
        while (p < pattern.Count && pattern[p].Kind == '*')
            p++;
        return p == pattern.Count;
    }

    private static bool Wildcard(string operand, bool before, bool after, string label)
    {
        var pattern = Pieces(operand);
        if (before)
            pattern.Insert(0, Run);
        if (after)
            pattern.Add(Run);
        return Matches(pattern, label.EnumerateRunes().ToArray());
    }

    // -1, 0 or 1 as the Item stands before, with or after the operand: number against number by
    // value, and otherwise as the culture orders the label and the operand, ignoring case.
    private static int Order(string label, double? number, string operand, CultureInfo culture)
    {
        if (number is { } own && double.TryParse(operand, NumberStyles.Float, CultureInfo.InvariantCulture, out var other) && double.IsFinite(other))
            return own < other ? -1 : own > other ? 1 : 0;
        return Math.Sign(culture.CompareInfo.Compare(label, operand, CompareOptions.IgnoreCase));
    }
}
