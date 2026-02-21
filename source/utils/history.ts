import {readFile, writeFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {getConfigDir} from './config.js';
import type {RepoQuery} from '../types.js';

const MAX_HISTORY = 20;

function getHistoryPath(): string {
	return path.join(getConfigDir(), 'history.json');
}

export async function loadHistory(): Promise<RepoQuery[]> {
	try {
		const raw = await readFile(getHistoryPath(), 'utf-8');
		return JSON.parse(raw) as RepoQuery[];
	} catch {
		return [];
	}
}

export async function saveQuery(query: RepoQuery): Promise<void> {
	const existing = await loadHistory();
	const updated = [query, ...existing].slice(0, MAX_HISTORY);
	const dir = getConfigDir();
	await mkdir(dir, {recursive: true});
	await writeFile(getHistoryPath(), JSON.stringify(updated, null, '\t'), 'utf-8');
}
