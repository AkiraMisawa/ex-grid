using System.Globalization;
using System.Security.Cryptography;
using ExGrid.Data.Csv;
using ExGrid.Readings;
using Xunit;

namespace ExGrid.Data.Tests;

/// <summary>
/// What the family reads a double and a date text as does not move with the .NET it runs on (ADR-0560): .NET 11
/// converts a double to a decimal of every binary digit and reads an hour written 24, and the packages hold what
/// .NET 10 answers. These run on whichever runtime runs the suite, and hold it to the same answers.
/// </summary>
public class RuntimeReadingTests
{
    private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;

    [Theory] // ADR-0560 section 1: a double is the decimal of its fifteen significant digits, on every runtime
    [InlineData(0.1, "0.1")]
    [InlineData(0.30000000000000004, "0.3")]
    [InlineData(1.005, "1.005")]
    [InlineData(-1234.5599999999999, "-1234.56")]
    [InlineData(123456789.123456789, "123456789.123457")]
    [InlineData(0.5, "0.5")]
    [InlineData(100, "100")]
    [InlineData(1e20, "100000000000000000000")]
    [InlineData(9007199254740993, "9007199254740990")]
    [InlineData(1e-28, "0.0000000000000000000000000001")]
    [InlineData(4e-29, "0")]
    [InlineData(-0.0, "0")]
    // The scaling is done in double arithmetic and a half rounds to even: correctly rounded, this ends in 01.
    [InlineData(89951218.38057005, "89951218.38057")]
    [InlineData(7.9228162514264e28, "79228162514264000000000000000")]
    public void A_double_reads_as_the_decimal_of_its_fifteen_digits(double value, string written)
    {
        Assert.Equal(written, DecimalReading.Of(value).ToString(Invariant));
    }

    [Theory] // ADR-0560 section 1: a float is the decimal of its seven, read from the float and never from a double of it
    [InlineData(0.1f, "0.1")]
    [InlineData(123456.789f, "123456.8")]
    [InlineData(16777217f, "16777220")]
    [InlineData(1e-10f, "0.0000000001")]
    [InlineData(2.5f, "2.5")]
    public void A_float_reads_as_the_decimal_of_its_seven_digits(float value, string written)
    {
        Assert.Equal(written, DecimalReading.Of(value).ToString(Invariant));
    }

    [Theory] // ADR-0560 section 1: what no decimal holds throws, as the conversion did
    [InlineData(double.NaN)]
    [InlineData(double.PositiveInfinity)]
    [InlineData(double.NegativeInfinity)]
    [InlineData(double.MaxValue)]
    [InlineData(79228162514264337593543950336.0)]
    public void A_double_no_decimal_holds_is_refused(double value)
    {
        Assert.Throws<OverflowException>(() => DecimalReading.Of(value));
        Assert.Throws<OverflowException>(() => DecimalReading.Of((float)value));
    }

    [Fact] // ADR-0560 section 1: 600,000 values read as .NET 10's conversion reads them, bit for bit, on every runtime
    public void The_reading_is_dotnet_10s_conversion_on_every_runtime()
    {
        Assert.Equal(DigestOnDotnet10, Digest(Read, Read));

        // Where the runtime is .NET 10, its own conversion of the same values is that digest too: value and scale.
        if (Environment.Version.Major == 10)
            Assert.Equal(DigestOnDotnet10, Digest(Cast, Cast));
    }

    // What the 600,000 values below read as on .NET 10.0.12, where the test holds the runtime's own conversion to
    // it. A runtime on which the reading differs reads a number otherwise than every application before it.
    private const string DigestOnDotnet10 = "15DB1FC63D102A1BD9EE1B8F03F3CEB0765A03A4DFCC94A039A09C5CC66ACCFA";

    private static string Digest(Func<double, decimal?> ofDouble, Func<float, decimal?> ofFloat)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var value in Doubles(300_000))
            hash.AppendData(System.Text.Encoding.ASCII.GetBytes(Bits(ofDouble(value))));
        foreach (var value in Floats(300_000))
            hash.AppendData(System.Text.Encoding.ASCII.GetBytes(Bits(ofFloat(value))));
        return Convert.ToHexString(hash.GetHashAndReset());
    }

    [Theory] // ADR-0560 section 2: an hour written 24 is no time, whichever .NET reads it
    [InlineData("2026-01-05T24:00:00.0000000", "yyyy-MM-dd'T'HH:mm:ss.fffffff")]
    [InlineData("2026-01-05T24:00:00", "yyyy-MM-dd'T'HH:mm:ss.FFFFFFF")]
    [InlineData("30.1.1999 24:00", "d.M.yyyy H:mm")]
    [InlineData("24 Jan 2024 24:00", "dd MMM yyyy HH:mm")]
    [InlineData("2024-12-24 24:00:00", "yyyy-MM-dd HH:mm:ss")]
    [InlineData("2026-01-05T24:00:00", "s")]
    [InlineData("24:00", "HH:mm")]
    public void An_hour_written_24_is_refused(string text, string format)
    {
        Assert.False(DateReading.TryExact(text, format, Invariant, DateTimeStyles.None, out DateTime _));
        Assert.Throws<FormatException>(() => DateReading.Exact(text, format, Invariant));
    }

    [Theory] // ADR-0560 section 2: a midnight that holds the digits 24 elsewhere is the midnight it writes
    [InlineData("2024-12-24 00:00:00", "yyyy-MM-dd HH:mm:ss", "2024-12-24T00:00:00")]
    [InlineData("24 Jan 2024 00:00", "dd MMM yyyy HH:mm", "2024-01-24T00:00:00")]
    [InlineData("24.12.2024 0:00", "d.M.yyyy H:mm", "2024-12-24T00:00:00")]
    [InlineData("2024-12-24", "yyyy-MM-dd", "2024-12-24T00:00:00")]
    [InlineData("2024-12-24T00:00:00", "s", "2024-12-24T00:00:00")]
    [InlineData("2026-01-05 23:24:24", "yyyy-MM-dd HH:mm:ss", "2026-01-05T23:24:24")]
    [InlineData("2026-01-05 12:00 AM", "yyyy-MM-dd hh:mm tt", "2026-01-05T00:00:00")]
    public void A_midnight_that_holds_24_elsewhere_is_read(string text, string format, string iso)
    {
        Assert.True(DateReading.TryExact(text, format, Invariant, DateTimeStyles.None, out DateTime date));
        Assert.Equal(DateTime.ParseExact(iso, "s", Invariant), date);
        Assert.Equal(date, DateReading.Exact(text, format, Invariant));
    }

    [Fact] // ADR-0560 section 2: a clock with an offset is read the same way, by the clock it shows
    public void An_hour_written_24_before_an_offset_is_refused()
    {
        const string format = "yyyy-MM-dd'T'HH:mm:ss.fffffffzzz";

        Assert.False(DateReading.TryExact("2026-01-05T24:00:00.0000000+09:00", format, Invariant, DateTimeStyles.None, out DateTimeOffset _));
        Assert.False(DateReading.TryExact("2024-12-24T24:00:00.0000000-00:24", format, Invariant, DateTimeStyles.None, out DateTimeOffset _));
        Assert.True(DateReading.TryExact("2024-12-24T00:00:00.0000000+00:24", format, Invariant, DateTimeStyles.None, out DateTimeOffset read));
        Assert.Equal(new DateTimeOffset(2024, 12, 24, 0, 0, 0, TimeSpan.FromMinutes(24)), read);
    }

    [Fact] // ADR-0560 section 2: under a format with a month's name every text reads as its fields say, and 24 is no hour
    public void Dates_under_a_format_dotnet_reads_are_what_their_fields_say()
    {
        const string format = "d MMM yyyy H:mm";
        var random = new Random(20261211);
        int[] years = [1, 1999, 2000, 2023, 2024, 2025, 2424, 9999];
        for (var i = 0; i < 20_000; i++)
        {
            var year = years[random.Next(years.Length)];
            var month = random.Next(1, 13);
            var day = random.Next(1, 33);
            var hour = random.Next(0, 26);
            var minute = random.Next(4) == 0 ? random.Next(0, 61) : 0;
            var text = $"{day} {Invariant.DateTimeFormat.GetAbbreviatedMonthName(month)} {year:0000} {hour}:{minute:00}";
            var isDate = day <= DateTime.DaysInMonth(year, month) && hour <= 23 && minute <= 59;

            var read = DateReading.TryExact(text, format, Invariant, DateTimeStyles.None, out DateTime date);

            Assert.True(isDate == read, $"'{text}': a date {isDate}, read {read}");
            if (read)
                Assert.Equal(new DateTime(year, month, day, hour, minute, 0), date);
        }
    }

    [Fact] // ADR-0560 section 2, ADR-0064: a CSV date under a format .NET reads refuses an hour of 24, as one read from its bytes does
    public void A_csv_date_refuses_an_hour_of_24_under_either_reader()
    {
        var decoded = new DateFormat("dd MMM yyyy HH:mm", Invariant);
        var compiled = new DateFormat("dd.MM.yyyy HH:mm", Invariant);
        Assert.False(decoded.ReadsBytes);
        Assert.True(compiled.ReadsBytes);

        Assert.False(decoded.TryRead("30 Jan 1999 24:00", out _));
        Assert.False(compiled.TryRead("30.01.1999 24:00"u8, out _));
        Assert.True(decoded.TryRead("24 Jan 2024 00:00", out var ticks));
        Assert.Equal(new DateTime(2024, 1, 24).Ticks, ticks);
    }

    private static decimal? Read(double value)
    {
        try { return DecimalReading.Of(value); }
        catch (OverflowException) { return null; }
    }

    private static decimal? Read(float value)
    {
        try { return DecimalReading.Of(value); }
        catch (OverflowException) { return null; }
    }

    private static decimal? Cast(double value)
    {
        try { return (decimal)value; }
        catch (OverflowException) { return null; }
    }

    private static decimal? Cast(float value)
    {
        try { return (decimal)value; }
        catch (OverflowException) { return null; }
    }

    // A decimal's four words, so that 0.5 and 0.50 are told apart; "beyond" for a value no decimal holds.
    private static string Bits(decimal? value)
        => value is { } held ? string.Join(',', decimal.GetBits(held).Select(word => word.ToString("x8", Invariant))) : "beyond";

    // Doubles of every kind a column holds and of every kind the conversion has a branch for: any bit pattern,
    // every binary exponent a decimal reaches and a little past both ends, amounts of two and three places, products,
    // and ties at the fifteenth digit at every scale.
    private static IEnumerable<double> Doubles(int rounds)
    {
        double[] edges =
        [
            0, double.Epsilon, 1e-28, 1e-29, 4e-29, 5e-29, 6e-29, 7.9228162514264337593543950335e28, 7.92281625142643e28,
            79228162514264337593543950336.0, 1e15, 1e14, 999999999999999.5, 99999999999999.95, 0.5, 0.1, 0.30000000000000004,
            1.005, 2.675, 9007199254740993, 1e22, 1e23, 1e27, 1e28, 123456789012345678, double.MaxValue, double.NaN, double.PositiveInfinity,
        ];
        foreach (var edge in edges)
        {
            yield return edge;
            yield return -edge;
            yield return Math.BitIncrement(edge);
            yield return Math.BitDecrement(edge);
        }
        var random = new Random(20261211);
        for (var i = 0; i < rounds / 6; i++)
        {
            yield return BitConverter.Int64BitsToDouble(random.NextInt64(long.MinValue, long.MaxValue));
            yield return BitConverter.UInt64BitsToDouble(((ulong)random.Next(1022 - 100, 1022 + 100) << 52) | ((ulong)random.NextInt64() & 0xFFFFFFFFFFFFF) | ((ulong)random.Next(2) << 63));
            yield return Math.Round(random.NextDouble() * 1e6, 2);
            yield return (random.Next(-1000000, 1000000) / 100.0) + (random.Next(0, 100) / 1000.0);
            yield return (random.NextInt64(100000000000000, 1000000000000000) + 0.5) / Math.Pow(10, random.Next(0, 20));
            yield return (random.NextInt64(100000000000000, 1000000000000000) + 0.5) * Math.Pow(10, random.Next(0, 14));
        }
    }

    private static IEnumerable<float> Floats(int rounds)
    {
        float[] edges = [0f, float.Epsilon, 1e-28f, 1e-29f, 5e-29f, 7.9228162e28f, 7.922816e28f, 1e7f, 1e6f, 9999999.5f, 0.1f, 16777217f, 1e22f, float.MaxValue, float.NaN];
        foreach (var edge in edges)
        {
            yield return edge;
            yield return -edge;
            yield return MathF.BitIncrement(edge);
            yield return MathF.BitDecrement(edge);
        }
        var random = new Random(20261212);
        for (var i = 0; i < rounds / 4; i++)
        {
            yield return BitConverter.Int32BitsToSingle(random.Next(int.MinValue, int.MaxValue));
            yield return BitConverter.UInt32BitsToSingle(((uint)random.Next(126 - 100, 126 + 100) << 23) | ((uint)random.Next() & 0x7FFFFF) | ((uint)random.Next(2) << 31));
            yield return (float)Math.Round(random.NextDouble() * 1e4, 2);
            yield return (random.Next(1000000, 10000000) + 0.5f) / MathF.Pow(10, random.Next(0, 12));
        }
    }
}
