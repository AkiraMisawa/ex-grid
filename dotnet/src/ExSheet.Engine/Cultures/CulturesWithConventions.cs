using System.Globalization;

namespace ExGrid.Cultures;

/// <summary>
/// A culture that carries a Consumer's own conventions (ADR-0511), as the Sheet engine meets one: it is refused
/// by name. The engine corrects a Held Culture's text to Excel's by the culture's name and keeps what it built
/// by that name, and a Sheet Document records its culture by name, so such a culture would be read as its
/// name's in some places and not in others (ADR-0511 section 4). <c>ExGrid.Data</c> holds the reader that
/// answers one.
/// </summary>
internal static class CulturesWithConventions
{
    /// <summary>Refuses the culture named <paramref name="name"/>.</summary>
    /// <exception cref="NotSupportedException">Always.</exception>
    internal static CultureInfo Read(string name) => throw new NotSupportedException(
        $"The culture '{name}' carries a Consumer's own conventions, which a Sheet does not read yet (ADR-0511, section 4).");
}
