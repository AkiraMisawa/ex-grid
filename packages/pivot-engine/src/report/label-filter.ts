// Whether an Item's label passes a Label Filter (ADR-0641), the C# engine's PivotLabelFilters member for
// member. The label is the one the report shows; the engine judges it and a Pivot Source never does, so two
// sources cannot read "contains" two ways. Case is ignored as two Items' texts are told apart
// (OrdinalIgnoreCase) for the wildcard comparisons, and as labels are ordered (the culture's collation) for
// the ordering ones.

import { numberOfText } from '../items/item-key';
import type { PivotLabelFilter } from '../layout/pivot-layout';
import { unreachable } from '../must';
import { foldedText } from '../text/casing';
import { compareInCulture } from '../text/collation';

/** What a Label Filter reads of an Item. */
export interface FilteredLabel {
    /** The label the report shows. */
    readonly label: string;
    /** Whether the Item is `(blank)`, which passes no comparison but a negation. */
    readonly isBlank: boolean;
    /** The number a number Item's label shows, which an ordering comparison reads when its operand is a
     * number too; `undefined` for any other Item. */
    readonly number: number | undefined;
}

// One piece of a wildcard pattern: a code point to match, `?` for any one, `*` for any run.
type Piece = { readonly kind: 'one' } | { readonly kind: 'run' } | { readonly kind: 'literal'; readonly codePoint: string };

const run: Piece = Object.freeze({ kind: 'run' });
const one: Piece = Object.freeze({ kind: 'one' });

/** The operand as pieces: `?` is any one character, `*` any run, and `~` before `?`, `*` or `~` takes it
 * literally; a `~` before anything else, or at the end, is itself. */
function pieces(operand: string): Piece[] {
    const points = Array.from(foldedText(operand));
    const result: Piece[] = [];
    for (let i = 0; i < points.length; i++) {
        const point = points[i];
        const next = points[i + 1];
        if (point === '~' && (next === '?' || next === '*' || next === '~')) {
            result.push({ kind: 'literal', codePoint: next });
            i++;
        } else if (point === '?') {
            result.push(one);
        } else if (point === '*') {
            result.push(run);
        } else if (point !== undefined) {
            result.push({ kind: 'literal', codePoint: point });
        }
    }
    return result;
}

/** Whether the whole text matches the pattern, by code point; a `*` backtracks to its last stand. */
function matches(pattern: readonly Piece[], text: readonly string[]): boolean {
    let p = 0;
    let t = 0;
    let starAt = -1;
    let starText = 0;
    while (t < text.length) {
        const piece = pattern[p];
        if (piece !== undefined && (piece.kind === 'one' || (piece.kind === 'literal' && piece.codePoint === text[t]))) {
            p++;
            t++;
        } else if (piece?.kind === 'run') {
            starAt = p;
            starText = t;
            p++;
        } else if (starAt >= 0) {
            p = starAt + 1;
            starText++;
            t = starText;
        } else {
            return false;
        }
    }
    while (pattern[p]?.kind === 'run') p++;
    return p === pattern.length;
}

function wildcard(operand: string, before: boolean, after: boolean, label: string): boolean {
    const pattern = [...(before ? [run] : []), ...pieces(operand), ...(after ? [run] : [])];
    return matches(pattern, Array.from(foldedText(label)));
}

/** -1, 0 or 1 as the Item stands before, with or after the operand: number against number by value, and
 * otherwise as the culture orders the label and the operand, ignoring case. */
function order(item: FilteredLabel, operand: string, culture: string): number {
    const operandNumber = item.number === undefined ? undefined : numberOfText(operand);
    if (item.number !== undefined && operandNumber !== undefined) {
        return item.number < operandNumber ? -1 : item.number > operandNumber ? 1 : 0;
    }
    return compareInCulture(culture, item.label, operand);
}

/** Whether an Item passes the filter under `culture`, the report's. */
export function passesLabelFilter(filter: PivotLabelFilter, item: FilteredLabel, culture: string): boolean {
    const { comparison, value } = filter;
    switch (comparison) {
        case 'equals': return !item.isBlank && wildcard(value, false, false, item.label);
        case 'doesNotEqual': return item.isBlank || !wildcard(value, false, false, item.label);
        case 'beginsWith': return !item.isBlank && wildcard(value, false, true, item.label);
        case 'doesNotBeginWith': return item.isBlank || !wildcard(value, false, true, item.label);
        case 'endsWith': return !item.isBlank && wildcard(value, true, false, item.label);
        case 'doesNotEndWith': return item.isBlank || !wildcard(value, true, false, item.label);
        case 'contains': return !item.isBlank && wildcard(value, true, true, item.label);
        case 'doesNotContain': return item.isBlank || !wildcard(value, true, true, item.label);
        case 'greaterThan': return !item.isBlank && order(item, value, culture) > 0;
        case 'greaterThanOrEqual': return !item.isBlank && order(item, value, culture) >= 0;
        case 'lessThan': return !item.isBlank && order(item, value, culture) < 0;
        case 'lessThanOrEqual': return !item.isBlank && order(item, value, culture) <= 0;
        case 'between':
        case 'notBetween': {
            const upper = filter.value2;
            if (upper === undefined) throw new TypeError(`A Label Filter that is ${comparison} has two operands.`);
            const within = !item.isBlank && order(item, value, culture) >= 0 && order(item, upper, culture) <= 0;
            return comparison === 'between' ? within : !within;
        }
        default: return unreachable(comparison);
    }
}
