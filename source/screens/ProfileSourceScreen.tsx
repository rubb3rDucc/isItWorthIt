import React, {useState} from 'react';
import {Box, Text, useInput} from 'ink';
import type {ProfileSource} from '../types.js';

type SourceOption = {
	id: ProfileSource;
	label: string;
	description: string;
};

const sourceOptions: SourceOption[] = [
	{
		id: 'github',
		label: 'GitHub Profile',
		description: 'Analyze your repos, languages, and contribution history',
	},
	{
		id: 'localDirectory',
		label: 'Local Directory',
		description: 'Scan a project folder for languages and frameworks',
	},
	{
		id: 'questionnaire',
		label: 'Questionnaire',
		description: 'Answer a few questions about your experience',
	},
	{
		id: 'resume',
		label: 'Resume / CV',
		description: 'Paste plain text and let the LLM extract skills',
	},
	{
		id: 'plainText',
		label: 'Plain Text',
		description: 'Describe what you\'ve built in your own words',
	},
];

type Props = {
	onComplete: (sources: ProfileSource[]) => void;
};

export default function ProfileSourceScreen({onComplete}: Props) {
	const [cursor, setCursor] = useState(0);
	const [selected, setSelected] = useState<Set<ProfileSource>>(new Set());

	useInput((input, key) => {
		if (key.upArrow) {
			setCursor(prev => (prev > 0 ? prev - 1 : sourceOptions.length - 1));
		} else if (key.downArrow) {
			setCursor(prev => (prev < sourceOptions.length - 1 ? prev + 1 : 0));
		} else if (input === ' ') {
			const option = sourceOptions[cursor]!;
			setSelected(prev => {
				const next = new Set(prev);
				if (next.has(option.id)) {
					next.delete(option.id);
				} else {
					next.add(option.id);
				}

				return next;
			});
		} else if (key.return) {
			if (selected.size > 0) {
				onComplete([...selected]);
			}
		}
	});

	return (
		<Box flexDirection="column" gap={1} padding={1}>
			<Text bold color="cyan">
				Profile Sources
			</Text>
			<Text>
				How should RepoRadar learn about your skills? Select one or more.
			</Text>
			<Text dimColor>
				↑↓ navigate · Space toggle · Enter confirm
			</Text>

			<Box flexDirection="column">
				{sourceOptions.map((option, index) => {
					const isSelected = selected.has(option.id);
					const isCursor = index === cursor;

					return (
						<Box key={option.id} gap={1}>
							<Text color={isCursor ? 'cyan' : undefined}>
								{isCursor ? '❯' : ' '}
							</Text>
							<Text>{isSelected ? '[✓]' : '[ ]'}</Text>
							<Text bold={isCursor}>{option.label}</Text>
							<Text dimColor>— {option.description}</Text>
						</Box>
					);
				})}
			</Box>

			{selected.size === 0 && (
				<Text dimColor italic>
					Select at least one source to continue.
				</Text>
			)}
		</Box>
	);
}
