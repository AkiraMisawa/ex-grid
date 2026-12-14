import { useState, type ReactElement } from 'react';
import { ExGrid } from '@ex-grid/react';
import { columns, kindOf, leadingCounts, source } from './PinnedTotalsParts';

// Three hundred positions and a totals line the source puts after them. The totals line is held at the bottom edge,
// and the first rows of the result under the header as many as the buttons say (ADR-0600).
export default function PinnedTotals(): ReactElement {
    const [leading, setLeading] = useState(1);
    return (
        <>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '12px', fontSize: '14px' }}>
                <span>Rows held under the header</span>
                {leadingCounts.map(count => (
                    <button key={count} type="button" aria-pressed={count === leading} onClick={() => { setLeading(count); }}>{count}</button>
                ))}
            </div>
            <ExGrid source={source} columns={columns} rowKind={kindOf} pinnedRowCount={leading} pinnedTrailingRowCount={1}
                viewportHeight={360} viewportWidth="stretch" />
        </>
    );
}
