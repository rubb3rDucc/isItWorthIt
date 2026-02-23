import React from 'react';
import {Box, Text} from 'ink';

export type KeyBinding = {
	key: string;
	label: string;
};

type Props = {
	bindings: KeyBinding[];
};

export default function StatusBar({bindings}: Props) {
	return (
		<Box borderStyle="single" borderTop borderBottom={false} borderLeft={false} borderRight={false}>
			{bindings.map(({key, label}, i) => (
				<Box key={i} marginRight={2}>
					<Text bold color="cyan">{key}</Text>
					<Text dimColor>:{label}</Text>
				</Box>
			))}
		</Box>
	);
}
