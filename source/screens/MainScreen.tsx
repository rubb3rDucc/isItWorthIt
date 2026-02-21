import React from 'react';
import {Box, Text} from 'ink';

export default function MainScreen() {
	return (
		<Box flexDirection="column" gap={1} padding={1}>
			<Text bold color="cyan">
				RepoRadar
			</Text>
			<Text>
				Analyze a GitHub repo and find out what you'd need to know to
				contribute.
			</Text>
			<Text dimColor>
				Main screen coming soon — repo URL input, history, and more.
			</Text>
		</Box>
	);
}
