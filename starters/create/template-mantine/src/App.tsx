import type { ReactElement } from 'react';
import { Text, Title } from '@mantine/core';
import { Temporal } from 'temporal-polyfill';
import { GridSource, type GridColumn } from '@ex-grid/core';
import { MantineExGrid } from '@ex-grid/mantine';
import { sampleTrades, type Trade } from './trades';

// Made once, outside the component: a new source or column list on every render would render every row again.
const source = GridSource.from(sampleTrades());
const notional = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const columns: readonly GridColumn<Trade>[] = [
    { name: 'Id', type: 'number', value: t => t.id },
    { name: 'Book', type: 'text', value: t => t.book },
    { name: 'Trader', type: 'text', value: t => t.trader },
    { name: 'Instrument', type: 'text', value: t => t.instrument },
    { name: 'Notional', type: 'number', value: t => t.notional, format: v => notional.format(v as number) },
    { name: 'Price', type: 'number', value: t => t.price },
    { name: 'TradeDate', type: 'date', value: t => t.tradeDate, header: 'Trade date', dateType: 'dateOnly' },
    { name: 'Confirmed', type: 'boolean', value: t => t.confirmed },
];

// Trade date's filter makes the dates typed into it with Temporal, so the grid is handed one: the browser's, or a
// polyfill's where the browser has none.
//
// MantineExGrid is the grid in Mantine's Paper: its menus and panels are Mantine's components, and its colours the
// theme's, dark scheme included.
export default function App(): ReactElement {
    return (
        <main>
            <Title order={1} size="h3">Trades</Title>
            <Text my="md">
                Click a cell and move with the arrow keys, drag or Shift+arrow to select, Ctrl+C to copy, and open a
                column's ▾ to sort and filter.
            </Text>
            <MantineExGrid withBorder striped highlightOnHover source={source} columns={columns} temporal={Temporal} viewportHeight={480} viewportWidth="stretch" />
        </main>
    );
}
