import { useState, type ReactElement } from 'react';
import { Button, Group, Text } from '@mantine/core';
import { MantineExGrid } from '@ex-grid/mantine';
import { columns, kindOf, leadingCounts, source } from './PinnedTotalsParts';

// Three hundred positions and a totals line the source puts after them. The totals line is held at the bottom edge,
// and the first rows of the result under the header as many as the buttons say (ADR-0600).
export default function PinnedTotalsMantine(): ReactElement {
    const [leading, setLeading] = useState(1);
    return (
        <>
            <Group gap="sm" mb="sm">
                <Text size="sm">Rows held under the header</Text>
                <Button.Group>
                    {leadingCounts.map(count => (
                        <Button key={count} size="xs" variant={count === leading ? 'filled' : 'default'} aria-pressed={count === leading}
                            onClick={() => { setLeading(count); }}>{count}</Button>
                    ))}
                </Button.Group>
            </Group>
            <MantineExGrid withBorder source={source} columns={columns} rowKind={kindOf} pinnedRowCount={leading} pinnedTrailingRowCount={1}
                viewportHeight={360} viewportWidth="stretch" />
        </>
    );
}
