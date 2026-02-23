import React from 'react';
import {Box, Text, useInput} from 'ink';
import type {RepoQuery} from '../types.js';
import Screen from '../components/Screen.js';

type Props = {
	query: RepoQuery;
	estimatedTokens: number;
	contextWindow: number;
	modelName: string;
	onConfirm: () => void;
	onCancel: () => void;
};

export default function LargeRepoWarningScreen({
	query,
	estimatedTokens,
	contextWindow,
	modelName,
	onConfirm,
	onCancel,
}: Props) {
	useInput((input, key) => {
		if (input === 'y' || key.return) {
			onConfirm();
		}
		if (input === 'q' || input === 'n' || key.escape) {
			onCancel();
		}
	});

	const usagePercent = Math.round((estimatedTokens / contextWindow) * 100);

	return (
		<Screen bindings={[{key: 'y/Enter', label: 'proceed anyway'}, {key: 'n/q', label: 'cancel'}]}>
			<Box flexDirection="column" padding={1} gap={1}>
				<Text bold color="yellow">Large repo warning</Text>

				<Text>
					<Text bold>{query.owner}/{query.repo}</Text>
					{' '}requires an estimated{' '}
					<Text bold color="yellow">{estimatedTokens.toLocaleString()} tokens</Text>
					{' '}but <Text bold>{modelName}</Text> is configured with a {contextWindow.toLocaleString()}-token context window ({usagePercent}% used).
				</Text>

				<Text dimColor>
					The model may produce incomplete or empty analysis fields for large repos.
					Consider switching to a larger model (e.g. qwen2.5:14b) for better results.
				</Text>

				<Text>Proceed anyway?</Text>
			</Box>
		</Screen>
	);
}
