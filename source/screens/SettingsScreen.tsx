import React, {useState, useEffect} from 'react';
import {Box, Text, useInput} from 'ink';
import TextInput from 'ink-text-input';
import type {Config} from '../types.js';
import {loadConfig, saveConfig} from '../utils/config.js';
import Screen from '../components/Screen.js';

type SettingRow =
	| {type: 'text'; key: keyof Config; label: string; placeholder: string; masked: boolean}
	| {type: 'toggle'; key: keyof Config; label: string};

const SETTINGS: SettingRow[] = [
	{type: 'text', key: 'githubToken', label: 'GitHub Token', placeholder: 'ghp_...', masked: true},
	{type: 'text', key: 'ollamaModel', label: 'Ollama Model', placeholder: 'gemma3:4b', masked: false},
	{type: 'toggle', key: 'skipProfileAnalysis', label: 'Skip Profile Analysis'},
];

type Props = {
	onBack: () => void;
};

export default function SettingsScreen({onBack}: Props) {
	const [config, setConfig] = useState<Config>({});
	const [cursor, setCursor] = useState(0);
	const [editing, setEditing] = useState(false);
	const [editValue, setEditValue] = useState('');

	useEffect(() => {
		loadConfig().then(setConfig);
	}, []);

	const currentSetting = SETTINGS[cursor]!;

	useInput((input, key) => {
		if (editing) {
			if (key.escape) {
				setEditing(false);
			}
			return;
		}

		if (input === 'q' || key.escape) {
			onBack();
			return;
		}

		if (input === 'j' || key.downArrow) {
			setCursor(c => Math.min(c + 1, SETTINGS.length - 1));
		} else if (input === 'k' || key.upArrow) {
			setCursor(c => Math.max(c - 1, 0));
		} else if (key.return) {
			if (currentSetting.type === 'text') {
				setEditValue((config[currentSetting.key] as string) ?? '');
				setEditing(true);
			} else if (currentSetting.type === 'toggle') {
				const updated = {...config, [currentSetting.key]: !config[currentSetting.key]};
				setConfig(updated);
				saveConfig(updated);
			}
		}
	}, {isActive: !editing});

	const handleEditSubmit = (value: string) => {
		const updated = {...config, [currentSetting.key]: value || undefined};
		setConfig(updated);
		saveConfig(updated);
		setEditing(false);
	};

	return (
		<Screen bindings={editing
			? [{key: 'Enter', label: 'save'}, {key: 'esc', label: 'cancel'}]
			: [{key: 'j/k', label: 'navigate'}, {key: 'Enter', label: 'edit'}, {key: 'q', label: 'back'}]
		}>
			<Box flexDirection="column" padding={1} gap={1}>
				<Text bold color="cyan">Settings</Text>

				<Box flexDirection="column">
					{SETTINGS.map((setting, i) => {
						const selected = i === cursor;
						const prefix = selected ? '>' : ' ';

						if (setting.type === 'text') {
							const rawValue = (config[setting.key] as string) ?? '';
							const displayValue = setting.masked && rawValue
								? '*'.repeat(Math.min(rawValue.length, 20))
								: rawValue || setting.placeholder;

							if (selected && editing) {
								return (
									<Box key={setting.key}>
										<Text bold color="cyan">{prefix} {setting.label}: </Text>
										<TextInput
											value={editValue}
											onChange={setEditValue}
											onSubmit={handleEditSubmit}
											placeholder={setting.placeholder}
										/>
									</Box>
								);
							}

							return (
								<Box key={setting.key}>
									<Text bold={selected} color={selected ? 'cyan' : undefined}>
										{prefix} {setting.label}:{' '}
									</Text>
									<Text dimColor={!rawValue}>{displayValue}</Text>
								</Box>
							);
						}

						const checked = Boolean(config[setting.key]);
						return (
							<Box key={setting.key}>
								<Text bold={selected} color={selected ? 'cyan' : undefined}>
									{prefix} {setting.label}: [{checked ? 'x' : ' '}]
								</Text>
							</Box>
						);
					})}
				</Box>
			</Box>
		</Screen>
	);
}
