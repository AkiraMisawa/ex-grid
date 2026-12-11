import type { ReactElement } from 'react';
import { ExGrid } from '@ex-grid/react';
import { columns, useWithheldActions } from './WithheldActionsParts';

export default function WithheldActions(): ReactElement {
    const { source, said, onAction, onRefused } = useWithheldActions();
    return (
        <>
            <ExGrid source={source} columns={columns} viewportHeight={300} viewportWidth="stretch" onAction={onAction} onRefused={onRefused} />
            <p role="status" style={{ margin: '12px 0 0', fontSize: 14 }}>{said}</p>
        </>
    );
}
