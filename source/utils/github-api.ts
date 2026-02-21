import type {GitHubRepoData} from '../types.js';

const BASE_URL = 'https://api.github.com';

// Custom error class with a statusCode field so callers can
// use `instanceof GitHubApiError` and then inspect the code.
export class GitHubApiError extends Error {
	constructor(
		message: string,
		public readonly statusCode: number,
	) {
		super(message);
		this.name = 'GitHubApiError';
	}
}

// Generic fetch wrapper — the caller specifies what shape the JSON
// response has via the type parameter T. This means downstream code
// gets full type checking instead of working with `any`.
async function githubGet<T>(path: string, token: string): Promise<T> {
	const response = await fetch(`${BASE_URL}${path}`, {
		headers: {
			Authorization: `Bearer ${token}`,
			Accept: 'application/vnd.github+json',
			'User-Agent': 'reporadar',
			'X-GitHub-Api-Version': '2022-11-28',
		},
	});

	if (response.status === 401) {
		throw new GitHubApiError(
			'Bad GitHub token — check that your token is valid and not expired.',
			401,
		);
	}

	if (response.status === 403) {
		const remaining = response.headers.get('x-ratelimit-remaining');
		if (remaining === '0') {
			const resetAt = response.headers.get('x-ratelimit-reset');
			const resetDate = resetAt
				? new Date(Number(resetAt) * 1000).toLocaleTimeString()
				: 'soon';
			throw new GitHubApiError(
				`GitHub rate limit exceeded. Resets at ${resetDate}.`,
				403,
			);
		}

		throw new GitHubApiError('GitHub API access forbidden (403).', 403);
	}

	if (response.status === 404) {
		throw new GitHubApiError(`Not found: ${path}`, 404);
	}

	if (!response.ok) {
		throw new GitHubApiError(
			`GitHub API error: ${response.status} ${response.statusText}`,
			response.status,
		);
	}

	return (await response.json()) as T;
}

// Fetches a file's content via the contents API, base64-decodes it.
// Returns null on 404 instead of throwing — "not found" is a valid
// result for optional files like CONTRIBUTING.md.
async function fetchFileContent(
	owner: string,
	repo: string,
	path: string,
	token: string,
): Promise<string | null> {
	try {
		const data = await githubGet<{content: string; encoding: string}>(
			`/repos/${owner}/${repo}/contents/${path}`,
			token,
		);

		if (data.encoding === 'base64') {
			return Buffer.from(data.content, 'base64').toString('utf-8');
		}

		return data.content;
	} catch (error) {
		if (error instanceof GitHubApiError && error.statusCode === 404) {
			return null;
		}

		throw error;
	}
}

// Fetches the top-level tree for a given branch.
// Returns just the entry paths (file/directory names).
async function fetchTree(
	owner: string,
	repo: string,
	branch: string,
	token: string,
): Promise<string[]> {
	const data = await githubGet<{
		tree: Array<{path: string; type: string}>;
	}>(`/repos/${owner}/${repo}/git/trees/${branch}`, token);

	return data.tree.map((entry) => entry.path);
}

// Known dependency files in priority order — first match wins.
const DEPENDENCY_FILES = [
	'package.json',
	'Cargo.toml',
	'go.mod',
	'pyproject.toml',
	'requirements.txt',
	'Gemfile',
	'pom.xml',
	'build.gradle',
	'composer.json',
];

// Pure function — no async, no side effects. Scans the tree
// for the first known dependency file it recognizes.
export function detectDependencyFile(tree: string[]): string | null {
	for (const file of DEPENDENCY_FILES) {
		if (tree.includes(file)) {
			return file;
		}
	}

	return null;
}

// Orchestrates all GitHub API calls to build a complete GitHubRepoData.
// Parallelizes where possible:
//   Phase 1 (parallel): repo metadata + languages + README + CONTRIBUTING
//   Phase 2 (needs default branch from metadata): tree
//   Phase 3 (needs tree): dependency file
export async function fetchRepoData(
	owner: string,
	repo: string,
	token: string,
): Promise<GitHubRepoData> {
	// Phase 1 — these four requests are independent, so fire them all at once.
	// Promise.all runs them concurrently and waits for all to resolve.
	// If we awaited them one by one, we'd wait ~4x as long.
	const [metadata, languages, readme, contributing] = await Promise.all([
		githubGet<{
			description: string | null;
			stargazers_count: number;
			topics: string[];
			default_branch: string;
		}>(`/repos/${owner}/${repo}`, token),
		githubGet<Record<string, number>>(
			`/repos/${owner}/${repo}/languages`,
			token,
		),
		fetchReadme(owner, repo, token),
		fetchFileContent(owner, repo, 'CONTRIBUTING.md', token),
	]);

	// Phase 2 — needs the default branch from metadata
	const tree = await fetchTree(owner, repo, metadata.default_branch, token);

	// Phase 3 — needs the tree to know which dependency file to fetch
	let dependencyFile: {name: string; content: string} | null = null;
	const depFileName = detectDependencyFile(tree);
	if (depFileName) {
		const content = await fetchFileContent(owner, repo, depFileName, token);
		if (content) {
			dependencyFile = {name: depFileName, content};
		}
	}

	return {
		owner,
		repo,
		description: metadata.description ?? '',
		stars: metadata.stargazers_count,
		topics: metadata.topics,
		defaultBranch: metadata.default_branch,
		languages,
		readme,
		contributing,
		dependencyFile,
		tree,
	};
}

// Fetches the README using the dedicated readme endpoint.
// This endpoint handles casing/extension variants automatically
// (README, readme.md, README.rst, etc.) so we don't have to guess.
async function fetchReadme(
	owner: string,
	repo: string,
	token: string,
): Promise<string | null> {
	try {
		const data = await githubGet<{content: string; encoding: string}>(
			`/repos/${owner}/${repo}/readme`,
			token,
		);

		if (data.encoding === 'base64') {
			return Buffer.from(data.content, 'base64').toString('utf-8');
		}

		return data.content;
	} catch (error) {
		if (error instanceof GitHubApiError && error.statusCode === 404) {
			return null;
		}

		throw error;
	}
}

// Pure function — converts GitHubRepoData into a markdown-formatted
// string suitable for feeding into the LLM analyzer.
export function formatRepoData(data: GitHubRepoData): string {
	const sections: string[] = [];

	// Repo info
	sections.push(`# ${data.owner}/${data.repo}\n`);
	if (data.description) {
		sections.push(`${data.description}\n`);
	}

	sections.push(`Stars: ${data.stars}`);
	if (data.topics.length > 0) {
		sections.push(`Topics: ${data.topics.join(', ')}`);
	}

	// Languages with percentages
	const totalBytes = Object.values(data.languages).reduce(
		(sum, bytes) => sum + bytes,
		0,
	);
	if (totalBytes > 0) {
		sections.push('\n## Languages\n');
		const languageLines = Object.entries(data.languages)
			.sort(([, a], [, b]) => b - a)
			.map(([lang, bytes]) => {
				const pct = ((bytes / totalBytes) * 100).toFixed(1);
				return `- ${lang}: ${pct}%`;
			});
		sections.push(languageLines.join('\n'));
	}

	// README
	if (data.readme) {
		sections.push('\n## README.md\n');
		sections.push(data.readme);
	} else {
		sections.push('\n## README.md\n');
		sections.push('_No README found._');
	}

	// CONTRIBUTING
	if (data.contributing) {
		sections.push('\n## CONTRIBUTING.md\n');
		sections.push(data.contributing);
	} else {
		sections.push('\n## CONTRIBUTING.md\n');
		sections.push('_No CONTRIBUTING.md found._');
	}

	// Dependency file
	if (data.dependencyFile) {
		sections.push(`\n## ${data.dependencyFile.name}\n`);
		sections.push('```');
		sections.push(data.dependencyFile.content);
		sections.push('```');
	} else {
		sections.push('\n## Dependency File\n');
		sections.push('_No recognized dependency file found._');
	}

	// Top-level structure
	sections.push('\n## Top-Level Structure\n');
	sections.push(data.tree.join('\n'));

	return sections.join('\n');
}
