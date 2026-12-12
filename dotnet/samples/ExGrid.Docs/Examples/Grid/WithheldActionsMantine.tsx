import type { ReactElement } from 'react';
import { Text } from '@mantine/core';
import { MantineExGrid } from '@ex-grid/mantine';
import { columns, useWithheldActions } from './WithheldActionsParts';

export default function WithheldActionsMantine(): ReactElement {
    const { source, said, onAction, onRefused } = useWithheldActions();
    return (
        <>
            <MantineExGrid withBorder source={source} columns={columns} viewportHeight={300} viewportWidth="stretch" onAction={onAction} onRefused={onRefused} />
            <Text size="sm" mt="sm" role="status">{said}</Text>
        </>
    );
}
