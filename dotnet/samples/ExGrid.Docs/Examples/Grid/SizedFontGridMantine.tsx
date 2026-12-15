import { useMemo, useState, type ReactElement } from 'react';
import { GridSource, type GridColumn, type GridFont } from '@ex-grid/core';
import { MantineExGrid } from '@ex-grid/mantine';
import { samplePositions, type Position } from './Positions';

const source = GridSource.from(samplePositions());
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const columns: readonly GridColumn<Position>[] = [
    { name: 'Id', type: 'number', value: p => p.id },
    { name: 'Trader', type: 'text', value: p => p.trader },
    { name: 'Instrument', type: 'text', value: p => p.instrument },
    { name: 'Quantity', type: 'number', value: p => p.quantity, format: v => whole.format(v as number), width: 100 },
    { name: 'Pnl', type: 'number', value: p => p.pnl, header: 'P&L', format: v => money.format(v as number), width: 110 },
];

const sizes: readonly number[] = [11, 12, 13, 14, 16, 18];
// '' leaves the family to the Wrapper's stack. The grid's own font, a size and a family, is measured by the browser;
// a font given with widths is the Wrapper's offline one.
const families: readonly string[] = ['', 'Georgia, serif', 'ui-monospace, monospace'];

export default function SizedFontGridMantine(): ReactElement {
    const [sizePx, setSizePx] = useState(13);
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
                        {families.map(name => <option key={name} value={name}>{name === '' ? 'the Wrapper\'s' : name}</option>)}
                    </select>
                </label>
            </div>
            <MantineExGrid withBorder source={source} columns={columns} font={font} density="standard" viewportHeight={300} viewportWidth="stretch" />
        </>
    );
}
