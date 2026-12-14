// The bundled sources and Pinned Rows (ADR-0600, sections 6 and 7): `GridSource.from` puts the Consumer's trailing
// rows after the result and asks for them again as the result changes (VZ-25), and `GridSource.fetch` reads the
// Pinned Rows its Window does not hold and hands them in its state's `pinned` (VZ-26). The C# core's counterpart is
// dotnet/tests/ExGrid.Tests/PinnedRowsSourceTests.cs.
import { describe, expect, it } from 'vitest';
import type { QueryColumn } from '../src/query/columns';
import type { GridPage, GridQuery } from '../src/source/fetching-source';
import { GridSource } from '../src/source/grid-source';
import { rowRange } from '../src/viewport/row-range';

interface Line {
    readonly id: number;
    readonly desk: string;
    readonly amount: number;
}

const columns: readonly QueryColumn<Line>[] = [
    { name: 'Id', type: 'number', value: line => line.id },
    { name: 'Desk', type: 'text', value: line => line.desk },
    { name: 'Amount', type: 'number', value: line => line.amount },
];

const lines = (): Line[] => [
    { id: 1, desk: 'Rates', amount: 30 },
    { id: 2, desk: 'Credit', amount: 10 },
    { id: 3, desk: 'Rates', amount: 20 },
];

const totalOf = (result: readonly Line[]): readonly Line[] => [{ id: 0, desk: 'Total', amount: result.reduce((sum, line) => sum + line.amount, 0) }];
const amounts = (window: readonly Line[]): number[] => window.map(line => line.amount);

describe('GridSource.from with trailing rows (ADR-0600 section 7, VZ-25)', () => {
    it('stands after the result whatever the Sort, counts in the total, and follows the Filter and an edit', () => {
        const source = GridSource.from(lines(), { trailingRows: totalOf });
        source.setColumns(columns);
        expect([amounts(source.snapshot().window), source.snapshot().totalCount]).toEqual([[30, 10, 20, 60], 4]);

        source.setSorts([{ column: 'Amount', direction: 'descending' }]);
        expect(amounts(source.snapshot().window)).toEqual([30, 20, 10, 60]);

        source.setFilter({ columns: { Desk: { clauses: [{ operator: 'equals', value: 'Rates' }] } } });
        expect([amounts(source.snapshot().window), source.snapshot().totalCount]).toEqual([[30, 20, 50], 3]);

        const edited = source.snapshot().window[1];
        if (edited === undefined) throw new Error('The filtered result holds two rows.');
        source.replaceRow(edited, { ...edited, amount: 25 });
        expect(amounts(source.snapshot().window)).toEqual([30, 25, 55]);
    });

    it('is not the source\'s row: replaceRow does not reach it', () => {
        const source = GridSource.from(lines(), { trailingRows: totalOf });
        source.setColumns(columns);
        const total = source.snapshot().window[3];
        if (total === undefined) throw new Error('The window holds the total.');
        expect(() => { source.replaceRow(total, { ...total, amount: 1 }); }).toThrow(/not in this source/);
    });

    it('moves the Row Sequence Version when the count of trailing rows moves, and not for a total asked again', () => {
        let count = 1;
        const source = GridSource.from(lines(), { trailingRows: result => (count === 1 ? totalOf(result) : []) });
        source.setColumns(columns);
        const first = source.snapshot().window[0];
        if (first === undefined) throw new Error('The result holds three rows.');
        source.replaceRow(first, { ...first, amount: 31 });
        const version = source.snapshot().rowSequenceVersion;
        count = 0;
        const again = source.snapshot().window[0];
        if (again === undefined) throw new Error('The result holds three rows.');
        source.replaceRow(again, { ...again, amount: 32 });
        expect([source.snapshot().window.length, source.snapshot().rowSequenceVersion]).toEqual([3, version + 1]);
    });

    it('refuses a trailing row that is a row of the result, or one under a key of the result, by name', () => {
        expect(() => GridSource.from(lines(), { trailingRows: result => result.slice(0, 1) })).toThrow(/same object/);
        expect(() => GridSource.from(lines(), { rowKey: line => line.id, trailingRows: () => [{ id: 1, desk: 'Total', amount: 0 }] })).toThrow(/Row Key '1'/);
    });

    it('takes the counts the grid tells it, and refuses one that is no whole number', () => {
        const source = GridSource.from(lines());
        expect(() => { source.setPinnedRows(2, 1); }).not.toThrow();
        expect(() => { source.setPinnedRows(-1, 0); }).toThrow(RangeError);
    });
});

/** A server over `count` rows, `Row n` at position n, that answers each question as it is asked. */
class Server {
    readonly asked: GridQuery[] = [];
    total: number;
    held: ((page: GridPage<string>) => void)[] = [];
    holds = false;

    constructor(count: number) {
        this.total = count;
    }

    readonly fetch = async (query: GridQuery): Promise<GridPage<string>> => {
        this.asked.push(query);
        const page = this.page(query);
        if (!this.holds) return page;
        return new Promise(resolve => { this.held.push(() => { resolve(this.page(query)); }); });
    };

    page(query: GridQuery): GridPage<string> {
        const start = Math.min(query.range.start, this.total);
        const end = Math.min(this.total, query.range.start + query.range.count);
        return { rows: Array.from({ length: end - start }, (_, i) => `Row ${start + i}`), start, totalCount: this.total };
    }
}

const settle = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('GridSource.fetch and Pinned Rows (ADR-0600 section 6, VZ-26)', () => {
    it('reads the Pinned Rows its Window does not hold, once each, and keeps them through a scroll', async () => {
        const server = new Server(1000);
        const source = GridSource.fetch(server.fetch, { readAheadRows: 0 });
        await source.needRange(rowRange(400, 20));
        source.setPinnedRows(2, 1);
        await settle();
        const pinned = (): string[] => (source.snapshot().pinned ?? []).map(each => `${each.position}:${each.row}`); // oxlint-disable-line ex-grid/no-stand-in-default -- none in hand is none
        expect(pinned()).toEqual(['0:Row 0', '1:Row 1', '999:Row 999']);
        const asked = server.asked.length;

        await source.needRange(rowRange(600, 20));
        await settle();
        expect([pinned(), server.asked.length]).toEqual([['0:Row 0', '1:Row 1', '999:Row 999'], asked + 1]);
    });

    it('asks nothing for Pinned Rows the Window holds', async () => {
        const server = new Server(10);
        const source = GridSource.fetch(server.fetch, { readAheadRows: 0 });
        await source.needRange(rowRange(0, 10));
        const asked = server.asked.length;
        source.setPinnedRows(2, 1);
        await settle();
        expect([source.snapshot().pinned, server.asked.length]).toEqual([undefined, asked]);
    });

    it('drops them on a Sort, and reads them again under it', async () => {
        const server = new Server(1000);
        const source = GridSource.fetch(server.fetch, { readAheadRows: 0 });
        source.setColumns([{ name: 'Row', type: 'text', value: (row: string) => row }]);
        await source.needRange(rowRange(400, 20));
        source.setPinnedRows(1, 0);
        await settle();
        expect(source.snapshot().pinned?.length).toBe(1);
        server.holds = true;
        source.setSorts([{ column: 'Row', direction: 'descending' }]);
        expect(source.snapshot().pinned).toBeUndefined();
        for (const answer of server.held.splice(0)) answer({ rows: [], start: 0, totalCount: 0 });
        await settle();
    });

    it('takes no Pinned Row read under a total the Window no longer has', async () => {
        const server = new Server(1000);
        const source = GridSource.fetch(server.fetch, { readAheadRows: 0 });
        await source.needRange(rowRange(400, 20));
        server.holds = true;
        source.setPinnedRows(0, 1);
        server.total = 900;
        server.holds = false;
        for (const answer of server.held.splice(0)) answer({ rows: [], start: 0, totalCount: 0 });
        await settle();
        expect(source.snapshot().pinned).toBeUndefined();
    });
});
