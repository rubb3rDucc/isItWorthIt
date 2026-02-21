import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import type {Config} from '../types.js';

export function getConfigDir(): string {
	return path.join(os.homedir(), '.config', 'reporadar');
}

function getConfigPath(): string {
	return path.join(getConfigDir(), 'config.json');
}

export async function loadConfig(): Promise<Config> {
	try {
		const raw = await readFile(getConfigPath(), 'utf-8');
		return JSON.parse(raw) as Config;
	} catch {
		// File doesn't exist yet or is malformed — both mean "no config"
		return {};
	}
}

export async function saveConfig(config: Config): Promise<void> {
	const dir = getConfigDir();
	await mkdir(dir, {recursive: true});
	await writeFile(getConfigPath(), JSON.stringify(config, null, '\t'), 'utf-8');
}
