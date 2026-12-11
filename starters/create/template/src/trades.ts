import { Temporal } from 'temporal-polyfill';

/** A trade: the rows this page shows. Replace it with your own type, and `sampleTrades` with your own rows. */
export interface Trade {
    readonly id: number;
    readonly book: string;
    readonly trader: string;
    readonly instrument: string;
    readonly currency: string;
    readonly notional: number;
    readonly price: number;
    readonly tradeDate: Temporal.PlainDate;
    readonly confirmed: boolean;
}

const books = ['Rates', 'Credit', 'FX', 'Equities'];
const traders = ['Ishikawa', 'Novak', 'Osei', 'Laurent', 'Haddad', 'Kowalski'];
const instruments = ['UST 10Y', 'Bund 5Y', 'EUR/USD', 'USD/JPY', 'iTraxx Main', 'CDX IG', 'SPX Dec', 'NKY Mar'];
const currencies = ['USD', 'EUR', 'JPY', 'GBP'];

/** `count` invented trades, the same on every call: the rows come from a fixed seed. */
export function sampleTrades(count = 1000): Trade[] {
    const next = seeded(20261003);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)] as T;
    const firstDay = Temporal.PlainDate.from('2026-09-01');
    return Array.from({ length: count }, (_, at) => ({
        id: 10_001 + at,
        book: pick(books),
        trader: pick(traders),
        instrument: pick(instruments),
        currency: pick(currencies),
        notional: Math.round((next() * 49 + 1) * 10) * 100_000,
        price: Math.round((next() * 40 + 80) * 1000) / 1000,
        tradeDate: firstDay.add({ days: Math.floor(next() * 30) }),
        confirmed: next() >= 0.25,
    }));
}

/** mulberry32: a small generator whose sequence is the same on every browser, from `start` on. */
function seeded(start: number): () => number {
    let seed = start;
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
