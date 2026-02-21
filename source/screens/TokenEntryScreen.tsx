import React, {useState} from 'react';
import {Box, Text} from 'ink';
import TextInput from 'ink-text-input';

type Props = {
	onComplete: (token: string) => void;
};

export default function TokenEntryScreen({onComplete}: Props) {
	const [token, setToken] = useState('');

	const handleSubmit = (value: string) => {
		const trimmed = value.trim();
		if (trimmed.length > 0) {
			onComplete(trimmed);
		}
	};

	return (
		<Box flexDirection="column" gap={1} padding={1}>
			<Text bold color="cyan">
				RepoRadar — GitHub Token Setup
			</Text>

			<Box flexDirection="column">
				<Text>
					To fetch repo data, RepoRadar needs a GitHub personal access token.
				</Text>
				<Text>
					Create one at{' '}
					<Text color="cyan" underline>
						https://github.com/settings/tokens
					</Text>
				</Text>
				<Text dimColor>
					The token is stored locally at ~/.config/reporadar/config.json
				</Text>
			</Box>

			<Box>
				<Text bold>Token: </Text>
				<TextInput
					value={token}
					onChange={setToken}
					onSubmit={handleSubmit}
					mask="*"
				/>
			</Box>
		</Box>
	);
}
