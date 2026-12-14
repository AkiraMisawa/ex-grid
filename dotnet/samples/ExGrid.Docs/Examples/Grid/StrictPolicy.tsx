import { useEffect, useState, type ReactElement } from 'react';
import { Temporal } from 'temporal-polyfill';
import { GridSource, type GridColumn } from '@ex-grid/core';
import { ExGrid } from '@ex-grid/react';
import { sampleTrades, type Trade } from './Trades';

const source = GridSource.from(sampleTrades());
const notional = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const columns: readonly GridColumn<Trade>[] = [
    { name: 'Id', type: 'number', value: t => t.id },
    { name: 'Book', type: 'text', value: t => t.book },
    { name: 'Trader', type: 'text', value: t => t.trader },
    { name: 'Instrument', type: 'text', value: t => t.instrument },
    { name: 'Notional', type: 'number', value: t => t.notional, format: v => notional.format(v as number) },
    { name: 'TradeDate', type: 'date', value: t => t.tradeDate, header: 'Trade date', dateType: 'dateOnly' },
];

// The policy this page runs under, as its meta element declares it: a Consumer's page sends it as a header.
const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content');

// The grid is mounted only once the page listens for what the browser refuses, so a refusal of the grid's first
// paint is counted too. Sort, filter, select, resize a column or open a menu: each refusal would be listed below.
export default function StrictPolicy(): ReactElement {
    const [refused, setRefused] = useState<readonly string[] | undefined>(undefined);
    useEffect(() => {
        const seen: string[] = [];
        const listen = (event: SecurityPolicyViolationEvent): void => {
            seen.push(`${event.effectiveDirective}: ${event.blockedURI === '' ? 'inline' : event.blockedURI}`);
            setRefused([...seen]);
        };
        document.addEventListener('securitypolicyviolation', listen);
        setRefused([]);
        return () => document.removeEventListener('securitypolicyviolation', listen);
    }, []);
    return (
        <div>
            <p><code>{policy ?? 'This page was opened without a policy, so nothing is refused here.'}</code></p>
            {refused !== undefined && <ExGrid source={source} columns={columns} temporal={Temporal} viewportHeight={280} viewportWidth="stretch" />}
            <p>
                {refused === undefined ? 'Listening…' : `The browser has refused ${refused.length} ${refused.length === 1 ? 'thing' : 'things'} on this page.`}
            </p>
            {refused !== undefined && refused.length > 0 && <ul>{refused.map((what, i) => <li key={i}>{what}</li>)}</ul>}
        </div>
    );
}
