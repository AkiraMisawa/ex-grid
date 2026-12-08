import { useState, type ReactElement } from 'react';
import { localeWith } from '@ex-grid/data';
import { RecordPivotSource, createPivotLayout, type PivotLayout } from '@ex-grid/pivot-engine';
import { ExPivot } from '@ex-grid/pivot-react';
import { holdingFields, sampleHoldings } from './HoldingsData';

// Made once, outside the component: a new source is a refresh.
const source = new RecordPivotSource(sampleHoldings(), holdingFields);

// Only the members to change, under the Culture Table's names. Everything else stays the table's.
const desk = localeWith('de-CH', { number: { group: "'", currencyGroup: "'", currencySymbol: 'Fr.' } });

const firstLayout: PivotLayout = createPivotLayout({
    rows: ['Custodian'],
    values: [
        { field: 'MarketValue', aggregation: 'sum', numberFormat: '#,##0.00' },
        { field: 'MarketValue', aggregation: 'sum', numberFormat: 'C2', caption: 'As currency' },
    ],
});

export default function OwnConventions(): ReactElement {
    const [layout, setLayout] = useState(firstLayout);
    const [own, setOwn] = useState(false);
    // A locale like any other: passed wherever one is taken.
    const locale = own ? desk : 'de-CH';
    return (
        <>
            <label>
                <input type="checkbox" checked={own} onChange={event => { setOwn(event.target.checked); }} />
                {" This desk's own conventions"}
            </label>
            <div style={{ marginTop: 12 }}>
                <ExPivot source={source} layout={layout} onLayoutChanged={({ layout: next }) => { setLayout(next); }}
                    locale={locale} showFieldList={false} viewportHeight={200} />
            </div>
            <p style={{ marginTop: 12 }}>
                The locale, as the pivot is given it: <code style={{ wordBreak: 'break-all' }}>{locale}</code>
            </p>
        </>
    );
}
