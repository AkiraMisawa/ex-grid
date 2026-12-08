using System.Globalization;

namespace ExGrid.Data;

/// <summary>
/// The Held Cultures: the cultures whose number and date conventions the family reads from its own Culture
/// Table and not from the machine (ADR-0510). .NET takes a culture's conventions from the operating system's
/// ICU, or from Windows, so the same culture can group, round or name a month differently on two machines, or
/// on one machine after an update. A Held Culture is written the same on every one of them.
/// </summary>
/// <remarks>
/// The table is .NET's own data, as one named version of ICU gave it (<see cref="Source"/>); writing it again
/// from a newer one is a change to the family, reviewed as one. It holds what a number, a currency amount, a
/// percentage, a date and a time are written with. It does not hold how text is compared or cased, the name
/// of an era, or another calendar than the Gregorian: those are the machine's.
/// </remarks>
public static class HeldCultures
{
    /// <summary>The names of the Held Cultures, as .NET spells them, in ordinal order.</summary>
    public static IReadOnlyList<string> Names => HeldCulture.Names;

    /// <summary>What the Culture Table was written from: the .NET runtime and the version of ICU.</summary>
    public static string Source => HeldCulture.Source;

    /// <summary>Whether a culture of this name is a Held Culture, whatever the name's case.</summary>
    /// <exception cref="ArgumentNullException"><paramref name="name"/> is <see langword="null"/>.</exception>
    public static bool Holds(string name) => HeldCulture.Holds(name);

    /// <summary>
    /// The culture the family reads where <paramref name="culture"/> is asked for, which every part of the
    /// family that takes a culture applies itself: a Consumer calls it to format a value of its own exactly as
    /// the family would.
    /// <para>A Held Culture is read <b>by its name</b>. The answer is a read-only culture of that name whose
    /// number and date conventions are the Culture Table's, whatever the given object holds: one whose
    /// separators were changed is read as its name's. Any other culture is answered as it was given: the
    /// invariant culture, a culture the table does not hold, whose conventions stay the machine's, and a culture
    /// given another calendar than the Gregorian. A culture <see cref="With"/> answered is read with the
    /// conventions it was given there (ADR-0511).</para>
    /// </summary>
    /// <exception cref="ArgumentNullException"><paramref name="culture"/> is <see langword="null"/>.</exception>
    public static CultureInfo Of(CultureInfo culture) => HeldCulture.Of(culture);

    /// <summary>
    /// <paramref name="culture"/> with a Consumer's own conventions (ADR-0511): a read-only culture to pass
    /// wherever the family takes one, or to set as the current culture. Every part of the family that takes a
    /// culture reads the given members and the Culture Table's for the rest, and a Blazor component hands them
    /// to its Script Core, so its screen shows them too.
    /// <para><paramref name="culture"/> is a Held Culture, or a culture this method answered, whose conventions
    /// are kept where <paramref name="conventions"/> gives no other. The answer's <see cref="CultureInfo.Name"/>
    /// is the Held Culture's, so .NET compares and cases text as that culture's, and its
    /// <see cref="CultureInfo.ToString"/> is the name that carries the conventions (<see cref="NameOf"/>).
    /// A clone of it is read with the conventions given here, whatever is changed on the clone. Conventions
    /// with no member answer the Held Culture as <see cref="Of"/> does.</para>
    /// <para>ExSheet refuses such a culture for now, by name (ADR-0511 section 4).</para>
    /// </summary>
    /// <exception cref="ArgumentNullException">An argument is <see langword="null"/>.</exception>
    /// <exception cref="ArgumentException">Naming the member: <paramref name="culture"/> is not a Held Culture, or
    /// was given another calendar than the Gregorian; a text is empty where it may not be, or holds a control
    /// character; a separator or a sign holds a digit; a decimal separator equals its group separator once the
    /// conventions are applied; a number is outside its range; a list is not seven day names or twelve month
    /// names; the short date pattern names no year, month or day.</exception>
    public static CultureInfo With(CultureInfo culture, CultureConventions conventions) => CulturesWithConventions.With(culture, conventions);

    /// <summary>
    /// The name a Script Core takes <paramref name="culture"/> by, which is what a Blazor component of the family
    /// sends its own: <see cref="CultureInfo.Name"/>, and for a culture <see cref="With"/> answered the name that
    /// carries its conventions, the one <c>@ex-grid/data</c>'s <c>localeWith</c> writes for the same conventions.
    /// The invariant culture's is empty, which a Script Core is told as <c>invariant</c>.
    /// </summary>
    /// <exception cref="ArgumentNullException"><paramref name="culture"/> is <see langword="null"/>.</exception>
    public static string NameOf(CultureInfo culture) => CulturesWithConventions.NameOf(culture);

    /// <summary>
    /// The culture of a name <see cref="NameOf"/> or a Script Core gave: for a name that carries conventions, the
    /// culture <see cref="With"/> answers for them, and for any other <see cref="CultureInfo.GetCultureInfo(string)"/>'s.
    /// Asked directly, .NET reads a name that carries conventions as the plain culture's and drops them without a word.
    /// </summary>
    /// <exception cref="ArgumentNullException"><paramref name="name"/> is <see langword="null"/>.</exception>
    /// <exception cref="ArgumentException">The name says it carries conventions and is not one written for a Held
    /// Culture's, or holds conventions <see cref="With"/> refuses.</exception>
    /// <exception cref="CultureNotFoundException">The name carries no conventions and .NET knows no culture by it.</exception>
    public static CultureInfo Named(string name) => CulturesWithConventions.Named(name);
}
