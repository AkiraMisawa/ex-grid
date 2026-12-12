namespace ExGrid.Readings;

/// <summary>
/// The decimal the family reads a <see cref="double"/> or a <see cref="float"/> as (ADR-0560): its fifteen
/// significant digits, a float's seven, at most 28 decimal places, the scaling done in double arithmetic and the
/// last digit rounded half to even. These are the steps .NET's own conversion took up to .NET 10, which the Script
/// Core's <c>decimalPartsOf</c> takes too. .NET 11 converts a double to the decimal of every digit its binary value
/// has, so <c>(decimal)0.1</c> is 0.1000000000000000055511151231 there: a cast would make a filter, a sum and a
/// cell's text depend on the runtime an application happens to run on. No shipped code casts; it reads here.
/// </summary>
internal static class DecimalReading
{
    // 10^n as the double the literal is, to the largest scale a decimal has.
    private static readonly double[] DoubleTens =
    [
        1e0, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13, 1e14,
        1e15, 1e16, 1e17, 1e18, 1e19, 1e20, 1e21, 1e22, 1e23, 1e24, 1e25, 1e26, 1e27, 1e28,
    ];

    // 10^n as a decimal, for the whole digits a value past its significant ones ends in: 14 at most after a
    // double's fifteen, 22 after a float's seven.
    private static readonly decimal[] DecimalTens =
    [
        1e0m, 1e1m, 1e2m, 1e3m, 1e4m, 1e5m, 1e6m, 1e7m, 1e8m, 1e9m, 1e10m, 1e11m, 1e12m, 1e13m, 1e14m,
        1e15m, 1e16m, 1e17m, 1e18m, 1e19m, 1e20m, 1e21m, 1e22m,
    ];

    /// <summary>
    /// A double as a decimal of its fifteen significant digits. A magnitude too small for 28 decimal places reads
    /// as 0, which a caller that must not flatten a value asks about itself.
    /// </summary>
    /// <exception cref="OverflowException">The value is not finite, or is beyond a decimal's range.</exception>
    internal static decimal Of(double value)
    {
        // One more than the power of two below the magnitude; a NaN's and an infinity's is past every decimal.
        var exponent = (int)((BitConverter.DoubleToUInt64Bits(value) >> 52) & 0x7FF) - 1022;
        return Read(value, exponent, significant: 15);
    }

    /// <summary>
    /// A float as a decimal of its seven significant digits, read from the float itself: widened to a double
    /// first it would be read at fifteen, with digits the float never held.
    /// </summary>
    /// <exception cref="OverflowException">The value is not finite, or is beyond a decimal's range.</exception>
    internal static decimal Of(float value)
    {
        var exponent = (int)((BitConverter.SingleToUInt32Bits(value) >> 23) & 0xFF) - 126;
        return Read(value, exponent, significant: 7);
    }

    private static decimal Read(double value, int exponent, int significant)
    {
        // The most a value is scaled by is 10^28, a little more than 2^93: a magnitude below 2^-94 cannot reach half
        // of the last place.
        if (exponent < -94)
            return 0m;
        if (exponent > 96)
            throw new OverflowException("The value is too large for a decimal, or is not a number.");

        var negative = value < 0;
        var scaled = negative ? -value : value;
        var most = DoubleTens[significant];
        // The power of ten that brings the value to its significant digits as a whole number, estimated from the
        // binary exponent (19728 / 2^16 is log10 2) and corrected by one below where the estimate fell short.
        var power = significant - 1 - ((exponent * 19728) >> 16);
        if (power >= 0)
        {
            if (power > 28)
                power = 28;
            scaled *= DoubleTens[power];
        }
        else if (power != -1 || scaled >= most)
        {
            scaled /= DoubleTens[-power];
        }
        else
        {
            power = 0;
        }
        if (scaled < most / 10 && power < 28)
        {
            scaled *= 10;
            power++;
        }

        // Half to even, as Math.Round rounds.
        var digits = (ulong)(long)Math.Round(scaled);
        if (digits == 0)
            return 0m;

        if (power < 0)
        {
            var whole = digits * DecimalTens[-power];
            return negative ? -whole : whole;
        }
        // Trailing zeros are not decimal places the value has: 0.5 is 0.5, not 0.500000000000000.
        for (var spare = Math.Min(power, significant - 1); spare > 0 && digits % 10 == 0; spare--)
        {
            digits /= 10;
            power--;
        }
        return new decimal((int)(uint)digits, (int)(uint)(digits >> 32), 0, negative, (byte)power);
    }
}
