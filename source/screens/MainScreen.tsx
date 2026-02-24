import React, { useState, useEffect } from 'react';
import { Box, Text, useInput, useApp } from 'ink';
import TextInput from 'ink-text-input';
import type { RepoQuery } from '../types.js';
import { parseGitHubUrl } from '../utils/github.js';
import { loadHistory, saveQuery } from '../utils/history.js';
import Screen from '../components/Screen.js';

type Props = {
	onAnalyze: (query: RepoQuery) => void;
	onProfile: () => void;
	onSettings: () => void;
	initialError?: string;
};

export default function MainScreen({ onAnalyze, onProfile, onSettings, initialError }: Props) {
	const [url, setUrl] = useState('');
	const [error, setError] = useState(initialError ?? '');
	const [history, setHistory] = useState<RepoQuery[]>([]);

	useEffect(() => {
		loadHistory().then(setHistory);
	}, []);

	const handleSubmit = async (value: string) => {
		const trimmed = value.trim();
		if (trimmed.length === 0) {
			return;
		}

		const parsed = parseGitHubUrl(trimmed);
		if (!parsed) {
			setError('Invalid GitHub URL. Try https://github.com/owner/repo or owner/repo');
			return;
		}

		setError('');
		setUrl('');

		const query: RepoQuery = {
			url: `https://github.com/${parsed.owner}/${parsed.repo}`,
			owner: parsed.owner,
			repo: parsed.repo,
			timestamp: new Date().toISOString(),
		};

		await saveQuery(query);
		const updated = await loadHistory();
		setHistory(updated);
		onAnalyze(query);
	};

	const {exit} = useApp();

	useInput((input, _key) => {
		if (input === 'p') {
			onProfile();
		}
		if (input === 's') {
			onSettings();
		}
		if (input === 'q') {
			exit();
		}
	});

	return (
		<Screen bindings={[{key: 'Enter', label: 'analyze'}, {key: 'p', label: 'profile'}, {key: 's', label: 'settings'}, {key: 'q', label: 'quit'}]}>
			<Box flexDirection="column" gap={1} padding={1}>
				<Text bold color="cyan">RepoRadar</Text>

				<Box>
					<Text bold>Repo URL: </Text>
					<TextInput
						value={url}
						onChange={value => {
							setUrl(value);
							if (error) {
								setError('');
							}
						}}
						onSubmit={handleSubmit}
						placeholder="https://github.com/owner/repo"
					/>
				</Box>

				{error && <Text color="red">{error}</Text>}

				<Box flexDirection="column" gap={1}>
					<Text bold>Recent Queries</Text>
					{history.length === 0 ? (
						<Text dimColor>No queries yet. Enter a GitHub repo URL above.</Text>
					) : (
						history.map(entry => (
							<Box key={entry.timestamp} gap={1}>
								<Text color="cyan">
									{entry.owner}/{entry.repo}
								</Text>
								<Text dimColor>
									{new Date(entry.timestamp).toLocaleDateString()}
								</Text>
							</Box>
						))
					)}
				</Box>
			</Box>
		</Screen>
	);
}
