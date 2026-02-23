import React from 'react';
import {Box} from 'ink';
import StatusBar, {type KeyBinding} from './StatusBar.js';

type Props = {
	bindings: KeyBinding[];
	children: React.ReactNode;
};

export default function Screen({bindings, children}: Props) {
	return (
		<Box flexDirection="column">
			{children}
			<StatusBar bindings={bindings} />
		</Box>
	);
}
