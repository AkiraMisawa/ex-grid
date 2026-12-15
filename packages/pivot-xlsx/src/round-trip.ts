// A double written as ExPivot.Xlsx writes it with the invariant culture (ADR-0370, section 2), so that a written part
// reads alike in both packages.

/**
 * C#'s `ToString("R", CultureInfo.InvariantCulture)` of a finite double: the shortest digits that read back as the same
 * number, in exponent form (`1E-05`, `1.2345678901234568E+17`) where the point stands more than seventeen places
 * right of the first digit or more than three places left of it.
 */
export function roundTrip(value: number): string {
    if (!Number.isFinite(value)) throw new RangeError(`${String(value)} is not a finite number.`);
    if (value === 0) return Object.is(value, -0) ? '-0' : '0';
    const match = /^(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(Math.abs(value).toExponential());
    if (match === null) throw new Error(`Internal: ${String(value)} is not written in exponent form.`);
    const [, first = '', rest = '', exponent = ''] = match;
    const digits = first + rest;
    const point = Number(exponent) + 1;
    const sign = value < 0 ? '-' : '';
    if (point > 17 || point < -3) {
        const e = point - 1;
        const mantissa = digits.length > 1 ? `${digits.slice(0, 1)}.${digits.slice(1)}` : digits;
        return `${sign}${mantissa}E${e < 0 ? '-' : '+'}${String(Math.abs(e)).padStart(2, '0')}`;
    }
    if (point <= 0) return `${sign}0.${'0'.repeat(-point)}${digits}`;
    if (point >= digits.length) return sign + digits + '0'.repeat(point - digits.length);
    return `${sign}${digits.slice(0, point)}.${digits.slice(point)}`;
}
