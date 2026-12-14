// C#'s decimal, as far as the engine computes in one (ADR-0060, ADR-0370 §3). The arithmetic the Aggregations are
// defined in, a decimal's sum, quotient, order and double, is @ex-grid/data's, which ExGrid's Selection Summary
// computes in too (DA-18); what is the engine's own is here: the exact sums of a whole column, held wider than a
// decimal in 128 bits as C#'s `Exactly` holds them, and what they finish into.

import { decimalCompare, decimalToNumber, type SnapshotDecimal } from '@ex-grid/data';
import { elementAt } from '../must';

export { decimalAdd, decimalCanonical, decimalCompare, decimalDivide, decimalOfWhole, decimalToNumber, decimalZero } from '@ex-grid/data';

const limit = 1n << 96n;
const maxScale = 28;

// 10^k for k = 0 to 28 as doubles, the table .NET's VarR8FromDec divides by; every one to 1e22 is exact.
const doublePowers: readonly number[] = Object.freeze([
    1e0, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13, 1e14,
    1e15, 1e16, 1e17, 1e18, 1e19, 1e20, 1e21, 1e22, 1e23, 1e24, 1e25, 1e26, 1e27, 1e28,
]);

/** 10^`power` as a double, for a power from 0 to 28. */
export function doubleTenTo(power: number): number {
    return elementAt(doublePowers, power);
}

let bigPowers: readonly bigint[] | undefined;

/** 10^`power` as a bigint, for a power from 0 to 28, from a table: every scale a decimal has, and every
 * difference of two. */
function tenToThe(power: number): bigint {
    bigPowers ??= Object.freeze(Array.from({ length: maxScale + 1 }, (_, n) => 10n ** BigInt(n)));
    return elementAt(bigPowers, power);
}

/** Whether two decimals are one value, whatever their scales. */
export function decimalEquals(a: SnapshotDecimal, b: SnapshotDecimal): boolean {
    return decimalCompare(a, b) === 0;
}

/**
 * An exact sum, a whole number of any width at a power of ten, as the decimal C# finishes it into: the one
 * form of the value, without trailing zeros, or `undefined` where no decimal holds it — more than 96 bits
 * once the trailing zeros are gone, or more than 28 places.
 */
export function decimalOfSum(value: bigint, scale: number): SnapshotDecimal | undefined {
    const canonical = canonicalWide(value, scale);
    if (canonical.scale > maxScale || abs(canonical.mantissa) >= limit) return undefined;
    return Object.freeze(canonical);
}

/** The double of an exact sum no decimal holds: its one form's whole number divided by its power of ten,
 * as C# divides an Int128 by `Math.Pow(10, scale)`. */
export function doubleOfSum(value: bigint, scale: number): number {
    const canonical = canonicalWide(value, scale);
    return Number(canonical.mantissa) / doubleTenTo(canonical.scale);
}

function canonicalWide(value: bigint, scale: number): { mantissa: bigint; scale: number } {
    if (value === 0n) return { mantissa: 0n, scale: 0 };
    let digits = value;
    let places = scale;
    while (places > 0 && digits % 10n === 0n) {
        digits /= 10n;
        places -= 1;
    }
    return { mantissa: digits, scale: places };
}

const wideMost = (1n << 127n) - 1n;
const wideLeast = -(1n << 127n);

/**
 * `a` × 10^-`aScale` plus `b` × 10^-`bScale` at the larger scale, as C#'s `Exactly.TryAdd` adds two exact sums
 * held in 128 bits, or `undefined` where either, at that scale, or their sum leaves 128 bits: the sum is
 * Excel's double from then on (ADR-0060).
 */
export function wideAdd(a: bigint, aScale: number, b: bigint, bScale: number): { sum: bigint; scale: number } | undefined {
    const scale = Math.max(aScale, bScale);
    const x = wideRescaled(a, aScale, scale);
    const y = wideRescaled(b, bScale, scale);
    if (x === undefined || y === undefined) return undefined;
    const sum = x + y;
    return sum > wideMost || sum < wideLeast ? undefined : { sum, scale };
}

// A whole number of 128 bits moved to a larger scale, or `undefined` where it would leave them: C#'s
// TryRescale, which refuses a magnitude above Int128.MaxValue / 10^k.
function wideRescaled(value: bigint, from: number, to: number): bigint | undefined {
    if (from === to || value === 0n) return value;
    const most = wideMost / tenToThe(to - from);
    return value > most || value < -most ? undefined : value * tenToThe(to - from);
}

/** The double of an exact sum as C#'s `Exactly.ToDouble` takes it: the decimal's, where a decimal holds the
 * sum, otherwise the quotient of its one form. */
export function doubleOfWide(value: bigint, scale: number): number {
    const exact = decimalOfSum(value, scale);
    return exact === undefined ? doubleOfSum(value, scale) : decimalToNumber(exact);
}

/** `value`'s whole number at `scale`, which is at least its own. */
export function scaledTo(value: SnapshotDecimal, scale: number): bigint {
    return scale === value.scale ? value.mantissa : value.mantissa * tenToThe(scale - value.scale);
}

function abs(value: bigint): bigint {
    return value < 0n ? -value : value;
}
