import {Ollama} from 'ollama';
import type {Config, RepoAnalysis} from '../types.js';

const ollama = new Ollama();

const DEFAULT_MODEL = 'gemma3:12b';

const SYSTEM_PROMPT = `You are a code repository analyzer. You will receive information about an open source repository (README, dependency files, etc.) and must analyze it.

Respond with a JSON object containing exactly these fields:
- "summary": A 2-3 sentence description of what the project is and does.
- "languages": Array of programming languages used, versions of those programming languages.
- "frameworks": Array of frameworks used (e.g. React, Express, Django).
- "tools": Array of notable tools, libraries, or infrastructure (e.g. Docker, ESLint, Jest).
- "domain": The project's domain (e.g. "web framework", "CLI tool", "data pipeline").
- "prerequisites": Array of knowledge/skills someone would need to contribute. List specific prerequisites, not generic ones. Instead of 'JavaScript knowledge', say 'understanding of ES modules and async/await patterns' if that's what the codebase actually requires.
- "setupSteps": Array of steps to set up the project locally. Skip generic git steps like forking and cloning — focus only on project-specific setup. Infer steps from the tooling: if you see a package.json with a "build" script and TypeScript in devDependencies, include the compile step even if the docs don't mention it. If there's a test script, include how to run tests. Include environment prerequisites (e.g. specific Node version, system dependencies). Order the steps in the sequence a first-time contributor would follow after cloning.
- "approachabilitySignals": Array of signals about how approachable the project is for new contributors (e.g. "has CONTRIBUTING.md", "uses standard tooling", "complex build system").
- "confidence": One of "low", "medium", or "high" — how confident you are in this analysis. Set confidence based on: does the repo have a README with setup instructions? A CONTRIBUTING.md? Are dependency files present? If most of these are missing, confidence should be low.
- "confidenceReason": A short explanation of why you chose that confidence level.

Respond ONLY with the JSON object. No other text.`;

export async function checkConnection(): Promise<boolean> {
	try {
		await ollama.list();
		return true;
	} catch {
		return false;
	}
}

export function getModel(config: Config): string {
	return config.ollamaModel ?? DEFAULT_MODEL;
}

export async function analyzeRepo(
	repoData: string,
	config: Config,
): Promise<RepoAnalysis> {
	const response = await ollama.chat({
		model: getModel(config),
		messages: [
			{role: 'system', content: SYSTEM_PROMPT},
			{role: 'user', content: repoData},
		],
		format: 'json',
	});

	const parsed: unknown = JSON.parse(response.message.content);

	// Validate that the response has the shape we expect.
	// The LLM might omit fields or use wrong types — we provide
	// defaults so the rest of the app can rely on the RepoAnalysis shape.
	const analysis = parsed as Record<string, unknown>;

	return {
		summary: typeof analysis['summary'] === 'string' ? analysis['summary'] : '',
		languages: asStringArray(analysis['languages']),
		frameworks: asStringArray(analysis['frameworks']),
		tools: asStringArray(analysis['tools']),
		domain: typeof analysis['domain'] === 'string' ? analysis['domain'] : '',
		prerequisites: asStringArray(analysis['prerequisites']),
		setupSteps: asStringArray(analysis['setupSteps']),
		approachabilitySignals: asStringArray(analysis['approachabilitySignals']),
		confidence: asConfidence(analysis['confidence']),
		confidenceReason:
			typeof analysis['confidenceReason'] === 'string'
				? analysis['confidenceReason']
				: '',
	};
}

function asStringArray(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.filter((item): item is string => typeof item === 'string');
}

function asConfidence(value: unknown): 'low' | 'medium' | 'high' {
	if (value === 'low' || value === 'medium' || value === 'high') return value;
	return 'low';
}
