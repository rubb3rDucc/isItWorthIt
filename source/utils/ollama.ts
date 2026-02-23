import {Ollama} from 'ollama';
import type {Config, RepoAnalysis} from '../types.js';

const ollama = new Ollama();

const DEFAULT_MODEL = 'gemma3:4b';

const SYSTEM_PROMPT = `You are a code repository analyzer. You will receive information about an open source repository (README, dependency files, etc.) and must analyze it.

Respond with a JSON object containing exactly these fields:
- "summary": A 2-3 sentence description of what the project is and does.
- "languages": Array of programming languages used, versions of those programming languages.
- "frameworks": Array of frameworks used (e.g. React, Express, Django).
- "tools": Array of notable tools, libraries, or infrastructure (e.g. Docker, ESLint, Jest).
- "domain": The project's domain (e.g. "web framework", "CLI tool", "data pipeline").
- "prerequisites": Array of knowledge/skills someone would need to contribute. List specific prerequisites, not generic ones. Instead of 'JavaScript knowledge', say 'understanding of ES modules and async/await patterns' if that's what the codebase actually requires. Use every available signal: directory structure reveals internal architecture and domain areas, recent issue titles and labels reveal active knowledge domains, and recent PR titles/descriptions reveal technologies in active use. Combine these with dependency files and documentation to produce concrete, specific prerequisites.
- "setupSteps": Array of steps to set up the project locally. Skip generic git steps like forking and cloning — focus only on project-specific setup. Infer steps from the tooling: if you see a package.json with a "build" script and TypeScript in devDependencies, include the compile step even if the docs don't mention it. If there's a test script, include how to run tests. Include environment prerequisites (e.g. specific Node version, system dependencies). Order the steps in the sequence a first-time contributor would follow after cloning.
- "approachabilitySignals": Array of signals about how approachable the project is for new contributors (e.g. "has CONTRIBUTING.md", "uses standard tooling", "complex build system"). If "Contributor Friendliness Metrics" data is provided, use it to inform these signals — reference concrete numbers like PR merge rate, issue response time, and first-timer PR acceptance when relevant.
- "confidence": One of "low", "medium", or "high" — how confident you are in this analysis. Set confidence based on: does the repo have a README with setup instructions? A CONTRIBUTING.md? Are dependency files present? If most of these are missing, confidence should be low.
- "confidenceReason": A short explanation of why you chose that confidence level.
- "mentoringSignal": A brief assessment (1-2 sentences) of how maintainers interact with first-time contributors, based on PR review comments if available. If no first-timer PR data is available, use an empty string.
- "platformCompatibility": Assess what platforms this project targets and whether the developer's platform (provided as "Developer Platform") can build and run it. Be specific: mention if workarounds exist (e.g. WSL for Windows users contributing to Unix projects, Docker as a fallback). If the project is platform-agnostic (web apps, most Node/Python/Go/Rust projects), say so. If no developer platform info is provided, just describe the project's target platforms. 1-3 sentences.

Respond ONLY with the JSON object. No other text.`;

// The context window we request from Ollama on every call.
export const NUM_CTX = 16384;

// Rough token estimate: code-heavy content is denser than prose,
// so we use 3 chars/token rather than the usual 4 to stay conservative.
export function estimateTokens(text: string): number {
	return Math.ceil(text.length / 3);
}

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
		options: {num_ctx: 16384},
	});

	let parsed: unknown;
	try {
		parsed = JSON.parse(response.message.content);
	} catch {
		throw new Error(
			`LLM returned malformed JSON. The model may not support structured output reliably. Try switching to a larger model via --model.`,
		);
	}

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
		mentoringSignal:
			typeof analysis['mentoringSignal'] === 'string'
				? analysis['mentoringSignal']
				: '',
		platformCompatibility:
			typeof analysis['platformCompatibility'] === 'string'
				? analysis['platformCompatibility']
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
