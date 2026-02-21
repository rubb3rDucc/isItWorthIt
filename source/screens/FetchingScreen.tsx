import React from 'react';
import {Box, Text} from 'ink';
import Spinner from 'ink-spinner';

type Props = {
	owner: string;
	repo: string;
	phase: 'github' | 'llm';
};

export default function FetchingScreen({owner, repo, phase}: Props) {
	const message =
		phase === 'github'
			? 'Fetching repo data from GitHub...'
			: 'Analyzing with LLM...';

	return (
		<Box flexDirection="column" padding={1} gap={1}>
			<Text bold color="cyan">
				{owner}/{repo}
			</Text>
			<Box gap={1}>
				<Spinner type="dots" />
				<Text>{message}</Text>
			</Box>
		</Box>
	);
}
