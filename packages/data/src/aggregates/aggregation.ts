// The eleven Aggregations, defined once (ADR-0060, ADR-0130, DA-18): what each counts and includes, the parts a set
// of values is summarised into, how one value is folded into each part, how two parts of one set merge, how a part
// is finished, and how an Aggregation is read from the parts. ExGrid's Selection Summary and ExPivot both answer
// through this module, so a pivot cell and the status bar cannot disagree over the same values. It is ExGrid.Data's
// Aggregation, AggregateArithmetic and AggregateAccumulator, transcribed: the order of every double operation is
// the C# one, so a sum agrees with it to the last bit.
//
// Every part combines exactly — counts and exact sums add, extremes compare, products multiply and running
// variances merge — so a total merged from its pieces is the total of its values, never a total of totals. Money
// stays exact until it cannot: then double, Excel's own arithmetic.

import type { SnapshotDecimal } from '../decimal';
import { unreachable } from '../must';
import { decimalAdd, decimalCanonical, decimalCompare, decimalDivide, decimalOfWhole, decimalToNumber, decimalZero } from './decimal-arithmetic';

/**
 * How a set of values is summarised: Excel's "Summarize Values By", and the figures of its status bar (ADR-0060,
 * ADR-0130). ExPivot's Value Fields and ExGrid's Selection Summary both mean exactly this. A number is in every
 * Aggregation; text, a Boolean and a date are counted by `count` and are never a number; a Blank is in none.
 */
export type Aggregation =
    | 'sum' | 'count' | 'average' | 'max' | 'min' | 'product' | 'countNumbers' | 'stdDev' | 'stdDevp' | 'var' | 'varp';

/** Every Aggregation, in the C# engine's order. */
export const aggregations: readonly Aggregation[] = Object.freeze(
    ['sum', 'count', 'average', 'max', 'min', 'product', 'countNumbers', 'stdDev', 'stdDevp', 'var', 'varp']);

/** Why an Aggregation's answer is not a number: `#DIV/0!` (an Average, a deviation or a variance of too few
 * numbers), `#NUM!` (a non-finite number among the values, or an answer that is not finite), or an error value
 * among the values, which leaves only the counts (ADR-0130). */
export type AggregateErrorKind = 'divideByZero' | 'notANumber' | 'errorAmongValues';

/**
 * An Aggregation's answer before it is shown: nothing (no value at all), an error, or a number. A number computed
 * exactly carries its decimal in `exact`, and `number` is the double C# converts that decimal to; one in Excel's
 * double arithmetic carries `exact` undefined.
 */
export type AggregateResult =
    | { readonly kind: 'empty' }
    | { readonly kind: 'error'; readonly error: AggregateErrorKind }
    | { readonly kind: 'number'; readonly number: number; readonly exact: SnapshotDecimal | undefined };

/**
 * The parts a set of values is summarised into, as bits (ADR-0066): an Aggregation reads only some, so only those
 * need to be kept. The counts are always kept, and are no bit.
 */
export const aggregateParts = Object.freeze({
    /** Sum and Average read the sum. */
    sum: 1,
    /** Max and Min read the extremes. */
    extremes: 2,
    /** Product reads the product. */
    product: 4,
    /** StdDev, StdDevp, Var and Varp read the running variance. */
    variance: 8,
    /** Every part. */
    all: 15,
});

/** The parts an Aggregation reads, as {@link aggregateParts}' bits: none for the two counts. */
export function aggregatePartsOf(aggregation: Aggregation): number {
    switch (aggregation) {
        case 'sum':
        case 'average': return aggregateParts.sum;
        case 'max':
        case 'min': return aggregateParts.extremes;
        case 'product': return aggregateParts.product;
        case 'stdDev':
        case 'stdDevp':
        case 'var':
        case 'varp': return aggregateParts.variance;
        case 'count':
        case 'countNumbers': return 0;
        default: throw new RangeError(`Unknown Aggregation '${String(aggregation satisfies never)}'.`);
    }
}

/** The counts every summarised set of values carries. */
export interface AggregateCounts {
    /** Values that are not Blank — Excel's COUNTA. */
    values: number;
    /** Values that are numbers, non-finite ones included. */
    numbers: number;
    /** A non-finite number was among the values: every Aggregation that reads numbers is `#NUM!`. */
    nonFinite: boolean;
}

/** The sum part: exact while every number was, double once one was not or the exact sum overflowed. */
export interface AggregateSum {
    /** The exact sum, while {@link AggregateSum.inexact} is false. */
    exact: SnapshotDecimal;
    /** The double sum, once {@link AggregateSum.inexact} is true. */
    double: number;
    /** Neumaier's running error of `double`, folded in once the part is finished. */
    compensation: number;
    /** Whether the sum left exactness for Excel's double. */
    inexact: boolean;
}

/** The extremes part: exact while every number was, double once one was not. */
export interface AggregateExtremes {
    /** The smallest number, exact, while {@link AggregateExtremes.inexact} is false. */
    exactMin: SnapshotDecimal;
    /** The largest number, exact, while {@link AggregateExtremes.inexact} is false. */
    exactMax: SnapshotDecimal;
    /** The smallest number, once {@link AggregateExtremes.inexact} is true. */
    min: number;
    /** The largest number, once {@link AggregateExtremes.inexact} is true. */
    max: number;
    /** Whether the extremes left exactness for Excel's double. */
    inexact: boolean;
}

/** The running variance: Welford's mean and sum of squared deviations, merged by Chan's rule. */
export interface AggregateVariance {
    /** The running mean. */
    mean: number;
    /** The running sum of squared deviations from the mean. */
    m2: number;
}

/** Counts of no value. */
export function noCounts(): AggregateCounts {
    return { values: 0, numbers: 0, nonFinite: false };
}

/** A sum that holds no number. */
export function noSum(): AggregateSum {
    return { exact: decimalZero, double: 0, compensation: 0, inexact: false };
}

/** Extremes that hold no number. */
export function noExtremes(): AggregateExtremes {
    return { exactMin: decimalZero, exactMax: decimalZero, min: 0, max: 0, inexact: false };
}

/** A running variance of no number. */
export function noVariance(): AggregateVariance {
    return { mean: 0, m2: 0 };
}

// ---- One number ---------------------------------------------------------------------------------

/** Folds an exact number into a sum; `first` when the sum held no number before. */
export function addExactToSum(sum: AggregateSum, value: SnapshotDecimal, first: boolean): void {
    if (sum.inexact) {
        addCompensated(sum, decimalToNumber(value));
        return;
    }
    if (first) {
        sum.exact = value;
        return;
    }
    const added = decimalAdd(sum.exact, value);
    if (added !== undefined) {
        sum.exact = added;
        return;
    }
    // The sum outgrew a decimal, as C#'s overflows: Excel's arithmetic from here on.
    sumToInexact(sum);
    addCompensated(sum, decimalToNumber(value));
}

/** Folds a finite double into a sum; `first` when the sum held no number before. */
export function addDoubleToSum(sum: AggregateSum, value: number, first: boolean): void {
    if (first) {
        sum.inexact = true;
        sum.double = value;
        return;
    }
    if (!sum.inexact) sumToInexact(sum);
    addCompensated(sum, value);
}

/** A sum leaves exactness for double, starting from the exact sum it had, converted. */
export function sumToInexact(sum: AggregateSum): void {
    sum.inexact = true;
    sum.double = decimalToNumber(sum.exact);
    sum.compensation = 0;
    sum.exact = decimalZero;
}

/** Adds to a double sum with Neumaier's compensation, as C#'s `AggregateArithmetic.Neumaier` does. */
export function addCompensated(sum: AggregateSum, value: number): void {
    const total = sum.double + value;
    sum.compensation += Math.abs(sum.double) >= Math.abs(value)
        ? (sum.double - total) + value
        : (value - total) + sum.double;
    sum.double = total;
}

/** Folds an exact number into extremes; `first` when they held no number before. */
export function addExactToExtremes(extremes: AggregateExtremes, value: SnapshotDecimal, first: boolean): void {
    if (extremes.inexact) {
        addInexact(extremes, decimalToNumber(value));
        return;
    }
    if (first) {
        extremes.exactMin = value;
        extremes.exactMax = value;
        return;
    }
    if (decimalCompare(value, extremes.exactMin) < 0) extremes.exactMin = value;
    if (decimalCompare(value, extremes.exactMax) > 0) extremes.exactMax = value;
}

/** Folds a finite double into extremes; `first` when they held no number before. */
export function addDoubleToExtremes(extremes: AggregateExtremes, value: number, first: boolean): void {
    if (first) {
        extremes.inexact = true;
        extremes.min = value;
        extremes.max = value;
        return;
    }
    if (!extremes.inexact) extremesToInexact(extremes);
    addInexact(extremes, value);
}

// The conversion is monotonic, so the double extremes of exact numbers are their exact extremes converted.
function extremesToInexact(extremes: AggregateExtremes): void {
    extremes.inexact = true;
    extremes.min = decimalToNumber(extremes.exactMin);
    extremes.max = decimalToNumber(extremes.exactMax);
    extremes.exactMin = decimalZero;
    extremes.exactMax = decimalZero;
}

function addInexact(extremes: AggregateExtremes, value: number): void {
    if (value < extremes.min) extremes.min = value;
    if (value > extremes.max) extremes.max = value;
}

/** Folds a number into a running variance by Welford's rule; `count` is the numbers with this one. */
export function addToVariance(variance: AggregateVariance, value: number, count: number): void {
    const delta = value - variance.mean;
    variance.mean += delta / count;
    variance.m2 += delta * (value - variance.mean);
}

// ---- Merging ------------------------------------------------------------------------------------

/** Folds `other`, the sum of other values of the same set, into `sum`; `first` when `sum` held no number before. */
export function mergeSum(sum: AggregateSum, other: AggregateSum, first: boolean): void {
    if (first) {
        Object.assign(sum, other);
        return;
    }
    if (!sum.inexact && !other.inexact) {
        const added = decimalAdd(sum.exact, other.exact);
        if (added !== undefined) {
            sum.exact = added;
            return;
        }
        sumToInexact(sum);
        addCompensated(sum, decimalToNumber(other.exact));
        return;
    }
    if (!sum.inexact) sumToInexact(sum);
    if (other.inexact) {
        addCompensated(sum, other.double);
        sum.compensation += other.compensation;
    } else {
        addCompensated(sum, decimalToNumber(other.exact));
    }
}

/** Folds `other`, the extremes of other values of the same set, into `extremes`; `first` when `extremes` held no
 * number before. */
export function mergeExtremes(extremes: AggregateExtremes, other: AggregateExtremes, first: boolean): void {
    if (first) {
        Object.assign(extremes, other);
        return;
    }
    if (!extremes.inexact && !other.inexact) {
        if (decimalCompare(other.exactMin, extremes.exactMin) < 0) extremes.exactMin = other.exactMin;
        if (decimalCompare(other.exactMax, extremes.exactMax) > 0) extremes.exactMax = other.exactMax;
        return;
    }
    if (!extremes.inexact) extremesToInexact(extremes);
    addInexact(extremes, other.inexact ? other.min : decimalToNumber(other.exactMin));
    addInexact(extremes, other.inexact ? other.max : decimalToNumber(other.exactMax));
}

/** Folds `other`, over `otherCount` numbers, into `variance`, over `count`, by Chan's rule. */
export function mergeVariance(variance: AggregateVariance, other: AggregateVariance, count: number, otherCount: number): void {
    if (count === 0) {
        Object.assign(variance, other);
        return;
    }
    const n = count + otherCount;
    const delta = other.mean - variance.mean;
    variance.mean += delta * otherCount / n;
    variance.m2 += other.m2 + (delta * delta * count * otherCount / n);
}

// ---- Finishing ----------------------------------------------------------------------------------

/** Ends a sum: a double takes its compensation in, and the figures it does not use are zeroed, so a part is one
 * value whatever path it took. */
export function finishSum(sum: AggregateSum): void {
    if (sum.inexact) {
        sum.double = sum.double + sum.compensation;
        sum.compensation = 0;
        sum.exact = decimalZero;
    } else {
        sum.double = 0;
        sum.compensation = 0;
    }
}

/** Ends extremes, as {@link finishSum} ends a sum. */
export function finishExtremes(extremes: AggregateExtremes): void {
    if (extremes.inexact) {
        extremes.exactMin = decimalZero;
        extremes.exactMax = decimalZero;
    } else {
        extremes.min = 0;
        extremes.max = 0;
    }
}

// ---- Reading an Aggregation ---------------------------------------------------------------------

const emptyResult: AggregateResult = Object.freeze({ kind: 'empty' });
const divideByZero: AggregateResult = Object.freeze({ kind: 'error', error: 'divideByZero' });
const notANumber: AggregateResult = Object.freeze({ kind: 'error', error: 'notANumber' });
const errorAmongValues: AggregateResult = Object.freeze({ kind: 'error', error: 'errorAmongValues' });

function exactResult(value: SnapshotDecimal): AggregateResult {
    return Object.freeze({ kind: 'number', number: decimalToNumber(value), exact: value });
}

// A double that is not finite is #NUM!, as Excel shows an overflowing figure.
function checked(value: number): AggregateResult {
    return Number.isFinite(value) ? Object.freeze({ kind: 'number', number: value, exact: undefined }) : notANumber;
}

function need<T>(part: T | undefined, aggregation: Aggregation): T {
    if (part === undefined) throw new Error(`${aggregation} reads a part that was not accumulated (ADR-0066).`);
    return part;
}

/**
 * An Aggregation's answer from finished parts, by the table in ADR-0060: empty where there is no value; a count
 * whatever the values are; `0` for Sum, Max, Min and Product, and `#DIV/0!` for Average and the deviations and
 * variances, where there are values but none is a number; `#NUM!` where a non-finite number was among them. An
 * exact answer is as the arithmetic left it, trailing zeros and all: {@link decimalCanonical} writes it canonical.
 * @throws Error The Aggregation reads a part that is not given.
 */
export function readAggregate(
    aggregation: Aggregation,
    counts: AggregateCounts,
    sum: AggregateSum | undefined,
    extremes: AggregateExtremes | undefined,
    product: number | undefined,
    variance: AggregateVariance | undefined,
): AggregateResult {
    if (counts.values === 0) return emptyResult;
    if (aggregation === 'count') return exactResult(decimalOfWhole(BigInt(counts.values)));
    if (aggregation === 'countNumbers') return exactResult(decimalOfWhole(BigInt(counts.numbers)));
    const noNumber = counts.numbers === 0;
    switch (aggregation) {
        case 'sum':
        case 'max':
        case 'min':
        case 'product':
            if (noNumber) return exactResult(decimalZero);
            break;
        case 'average':
        case 'stdDev':
        case 'stdDevp':
        case 'var':
        case 'varp':
            if (noNumber) return divideByZero;
            break;
        default:
            return unreachable(aggregation);
    }
    if (counts.nonFinite) return notANumber;
    const n = counts.numbers;
    switch (aggregation) {
        case 'sum': {
            const s = need(sum, aggregation);
            return s.inexact ? checked(s.double + s.compensation) : exactResult(s.exact);
        }
        case 'average': {
            const s = need(sum, aggregation);
            return s.inexact ? checked((s.double + s.compensation) / n) : exactResult(decimalDivide(s.exact, n));
        }
        case 'max': {
            const e = need(extremes, aggregation);
            return e.inexact ? checked(e.max) : exactResult(e.exactMax);
        }
        case 'min': {
            const e = need(extremes, aggregation);
            return e.inexact ? checked(e.min) : exactResult(e.exactMin);
        }
        case 'product':
            return checked(need(product, aggregation));
        case 'stdDev':
            return n < 2 ? divideByZero : checked(Math.sqrt(Math.max(0, need(variance, aggregation).m2) / (n - 1)));
        case 'stdDevp':
            return checked(Math.sqrt(Math.max(0, need(variance, aggregation).m2) / n));
        case 'var':
            return n < 2 ? divideByZero : checked(Math.max(0, need(variance, aggregation).m2) / (n - 1));
        case 'varp':
            return checked(Math.max(0, need(variance, aggregation).m2) / n);
        default:
            return unreachable(aggregation);
    }
}

// ---- One set of values ----------------------------------------------------------------------------

/**
 * One set of values summarised into the parts the Aggregations read (ADR-0060/0130), through the arithmetic above —
 * the definition ExPivot's engine reads column by column. ExGrid.Data's `AggregateAccumulator`. A value is folded in
 * by what it is, which its caller decides:
 *
 * - an exact number, {@link AggregateAccumulator.addExact}: a Decimal;
 * - a number in Excel's double, {@link AggregateAccumulator.addDouble}: a non-finite one makes every Aggregation
 *   that reads numbers `#NUM!`;
 * - anything else that is not Blank, {@link AggregateAccumulator.addOther}: text, a Boolean, a date, counted and
 *   never a number;
 * - an error value, {@link AggregateAccumulator.addError}: counted and never a number, and every Aggregation that
 *   reads numbers is then that error; `count` and `countNumbers` still answer, as Excel's status bar still shows
 *   Count and Numerical Count.
 *
 * A Blank is in none, so it is never added.
 */
export class AggregateAccumulator {
    readonly #parts: number;
    readonly #counts: AggregateCounts = noCounts();
    readonly #sum: AggregateSum = noSum();
    readonly #extremes: AggregateExtremes = noExtremes();
    #product = 0;
    readonly #variance: AggregateVariance = noVariance();
    #error = false;

    /**
     * An accumulator of no value, keeping the parts named, {@link aggregateParts}' bits: every part unless fewer are
     * asked, and an Aggregation that reads a part not kept is refused when it is read.
     * @throws RangeError `parts` holds a bit that is no part.
     */
    constructor(parts: number = aggregateParts.all) {
        if (!Number.isInteger(parts) || parts < 0 || (parts & ~aggregateParts.all) !== 0) throw new RangeError(`${String(parts)} names no set of aggregate parts.`);
        this.#parts = parts;
    }

    /** How many values were not Blank. */
    get values(): number {
        return this.#counts.values;
    }

    /** How many values were numbers. */
    get numbers(): number {
        return this.#counts.numbers;
    }

    /** Folds in an exact number. */
    addExact(value: SnapshotDecimal): void {
        const counts = this.#counts;
        counts.values++;
        if (!counts.nonFinite) {
            const first = counts.numbers === 0;
            if (this.#keeps(aggregateParts.sum)) addExactToSum(this.#sum, value, first);
            if (this.#keeps(aggregateParts.extremes)) addExactToExtremes(this.#extremes, value, first);
            this.#addInexactParts(decimalToNumber(value), first, counts.numbers + 1);
        }
        counts.numbers++;
    }

    /** Folds in a number in Excel's double: never read as a decimal, and `#NUM!` when it is not finite. */
    addDouble(value: number): void {
        const counts = this.#counts;
        counts.values++;
        if (!Number.isFinite(value)) {
            counts.nonFinite = true;
            counts.numbers++;
            return;
        }
        if (!counts.nonFinite) {
            const first = counts.numbers === 0;
            if (this.#keeps(aggregateParts.sum)) addDoubleToSum(this.#sum, value, first);
            if (this.#keeps(aggregateParts.extremes)) addDoubleToExtremes(this.#extremes, value, first);
            this.#addInexactParts(value, first, counts.numbers + 1);
        }
        counts.numbers++;
    }

    /** Folds in a value that is neither Blank nor a number: counted, never a number. */
    addOther(): void {
        this.#counts.values++;
    }

    /** Folds in an error value: counted and never a number. Every Aggregation that reads numbers is then that error;
     * `count` and `countNumbers` still answer (ADR-0130). */
    addError(): void {
        this.#counts.values++;
        this.#error = true;
    }

    /**
     * An Aggregation's answer over the values folded in so far, an exact one canonical, as C#'s accumulator reads it.
     * @throws Error The Aggregation reads a part this accumulator was made without.
     */
    read(aggregation: Aggregation): AggregateResult {
        const needed = aggregatePartsOf(aggregation);
        if ((this.#parts & needed) !== needed) {
            throw new Error(`${aggregation} reads a part this accumulator was made without; make it with that part (ADR-0066).`);
        }
        if (this.#error && aggregation !== 'count' && aggregation !== 'countNumbers') return errorAmongValues;
        const sum = { ...this.#sum };
        finishSum(sum);
        const extremes = { ...this.#extremes };
        finishExtremes(extremes);
        const result = readAggregate(aggregation, this.#counts, sum, extremes, this.#product, this.#variance);
        return result.kind === 'number' && result.exact !== undefined ? exactResult(decimalCanonical(result.exact)) : result;
    }

    #keeps(part: number): boolean {
        return (this.#parts & part) !== 0;
    }

    // The parts kept in double, the product and the running variance; `count` is the numbers with this one.
    #addInexactParts(value: number, first: boolean, count: number): void {
        if (this.#keeps(aggregateParts.product)) this.#product = first ? value : this.#product * value;
        if (this.#keeps(aggregateParts.variance)) addToVariance(this.#variance, value, count);
    }
}
