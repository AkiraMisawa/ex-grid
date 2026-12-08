import { useState, type ReactElement } from 'react';
import { FormatCode } from '@ex-grid/core';
import { heldCultureNames, ticksFromText } from '@ex-grid/data';

const names = heldCultureNames();
const day = new Date(2026, 2, 5, 14, 7, 9);
const ticks = ticksFromText('2026-03-05T14:07:09');

/** A value as a Format Code writes it in a locale: a Held Culture's conventions are the Culture Table's. */
function written(code: string, value: number | bigint, locale: string): string {
    const reading = FormatCode.tryParse(code);
    if (!('format' in reading)) throw new Error(`The format code ${code} ${reading.reason}.`);
    return reading.format.format(value, locale);
}

const twoPlaces = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;

// What the family writes, and what the browser's Intl writes by itself for the same value.
const rows: readonly (readonly [string, (locale: string) => string, (locale: string) => string])[] = [
    ['A number',
        locale => written('#,##0.00', 1234567.5, locale),
        locale => new Intl.NumberFormat(locale, twoPlaces).format(1234567.5)],
    ['A negative number',
        locale => written('#,##0.00', -1234.5, locale),
        locale => new Intl.NumberFormat(locale, twoPlaces).format(-1234.5)],
    ["A month's name",
        locale => written('mmmm', ticks, locale),
        locale => new Intl.DateTimeFormat(locale, { month: 'long' }).format(day)],
    ["A day's short name",
        locale => written('ddd', ticks, locale),
        locale => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day)],
    ['A time of day',
        locale => written('h:mm AM/PM', ticks, locale),
        locale => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }).format(day)],
];

export default function HeldCultureConventions(): ReactElement {
    const [name, setName] = useState('de-CH');
    return (
        <>
            <label>
                Culture
                <select value={name} onChange={event => { setName(event.target.value); }} style={{ marginLeft: 8 }}>
                    {names.map(each => <option key={each} value={each}>{each}</option>)}
                </select>
            </label>
            <table style={{ borderSpacing: '16px 4px', marginLeft: -16, marginTop: 12 }}>
                <thead>
                    <tr><th /><th>The Culture Table's</th><th>This browser's own</th></tr>
                </thead>
                <tbody>
                    {rows.map(([what, held, own]) => (
                        <tr key={what}>
                            <td>{what}</td>
                            <td><code>{held(name)}</code></td>
                            <td><code>{own(name)}</code></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
}
