import type { ReactElement } from 'react';
import Typography from '@mui/material/Typography';
import { Temporal } from 'temporal-polyfill';
import { GridSource, type GridColumn } from '@ex-grid/core';
import { MuiExGrid } from '@ex-grid/mui';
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
// MuiExGrid is the grid in MUI's Paper: its menus and panels are MUI's components, and its colours the theme's,
// dark scheme included.
export default function App(): ReactElement {
    return (
        <main>
            <Typography variant="h5" component="h1">Trades</Typography>
            <Typography sx={{ my: 2 }}>
                Click a cell and move with the arrow keys, drag or Shift+arrow to select, Ctrl+C to copy, and open a
                column's ▾ to sort and filter.
            </Typography>
            <MuiExGrid stripeRows highlightHoverRow source={source} columns={columns} temporal={Temporal} viewportHeight={480} viewportWidth="stretch" />
        </main>
    );
}
