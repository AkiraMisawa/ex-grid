using System.Globalization;

namespace ExGrid.Cultures;

/// <summary>
/// The name of a culture that carries a Consumer's own conventions (ADR-0511): the Held Culture's name, then a
/// BCP 47 private-use part that holds the conventions. A culture <c>HeldCultures.With</c> made writes itself
/// (<see cref="CultureInfo.ToString"/>) as that name, while its <see cref="CultureInfo.Name"/> stays the Held
/// Culture's, so .NET reads it as that culture and every part of the family can tell it carries conventions,
/// whichever assembly made it.
/// </summary>
internal static class ConventionsName
{
    /// <summary>What begins the part of a name that carries conventions: BCP 47's private use, then whose it is.</summary>
    internal const string Marker = "-x-exgrid-";

    /// <summary>Whether <paramref name="name"/> says it carries conventions; whether it holds valid ones is its reader's to say.</summary>
    internal static bool Says(string name) => name.Contains(Marker, StringComparison.OrdinalIgnoreCase);

    /// <summary>The name <paramref name="culture"/> carries its conventions in, or <see langword="null"/> for a culture that carries none.</summary>
    internal static string? Of(CultureInfo culture)
    {
        // A CultureInfo itself writes its name. Only a type of its own can write another, and asking costs one comparison.
        if (culture.GetType() == typeof(CultureInfo)) return null;
        var written = culture.ToString();
        return Says(written) ? written : null;
    }
}
