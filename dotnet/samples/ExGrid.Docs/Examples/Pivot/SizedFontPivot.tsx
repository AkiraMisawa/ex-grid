import { useMemo, useState, type ReactElement } from 'react';
import type { GridFont } from '@ex-grid/core';
import { RecordPivotSource, createPivotLayout, type PivotLayout } from '@ex-grid/pivot-engine';
import { ExPivot } from '@ex-grid/pivot-react';
import { salesFields, sampleSales } from './SalesData';

// Made once, outside the component: a new source is a refresh.
const source = new RecordPivotSource(sampleSales(), salesFields);
const firstLayout: PivotLayout = createPivotLayout({
    rows: ['Region'],
    columns: ['Year'],
    values: [{ field: 'Revenue', aggregation: 'sum', numberFormat: '#,##0' }],
});
const sizes: readonly number[] = [11, 13, 16, 18];
// '' leaves the family to the stylesheet's.
const families: readonly string[] = ['', 'Georgia, serif', 'ui-monospace, monospace'];

export default function SizedFontPivot(): ReactElement {
    const [layout, setLayout] = useState(firstLayout);
    const [sizePx, setSizePx] = useState(16);
    const [family, setFamily] = useState('');
    const font = useMemo((): GridFont => (family === '' ? { sizePx } : { sizePx, family }), [sizePx, family]);
    return (
        <>
            <div className="bar">
                <label>
                    Size{' '}
                    <select value={sizePx} onChange={event => { setSizePx(Number(event.target.value)); }}>
                        {sizes.map(px => <option key={px} value={px}>{px}px</option>)}
                    </select>
                </label>
                <label>
                    Family{' '}
                    <select value={family} onChange={event => { setFamily(event.target.value); }}>
                        {families.map(name => <option key={name} value={name}>{name === '' ? 'the stylesheet\'s' : name}</option>)}
                    </select>
                </label>
            </div>
            <ExPivot source={source} layout={layout} onLayoutChanged={({ layout: next }) => { setLayout(next); }} font={font} rowHeight={28} viewportHeight={360} />
        </>
    );
}
