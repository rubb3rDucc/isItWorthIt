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
export async function githubGet<T>(path: string, token: string): Promise<T> {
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

// Fetches the tree two levels deep for a given branch.
// Uses ?recursive=1 and filters to depth ≤ 2 to reveal internal
// architecture (e.g. src/compiler/, packages/cli/) without fetching
// the entire tree of large repos.
async function fetchTree(
	owner: string,
	repo: string,
	branch: string,
	token: string,
): Promise<string[]> {
	const data = await githubGet<{
		tree: Array<{path: string; type: string}>;
		truncated?: boolean;
	}>(`/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`, token);

	return data.tree
		.filter((entry) => {
			const depth = entry.path.split('/').length;
			return depth <= 2;
		})
		.map((entry) =>
			entry.type === 'tree' ? `${entry.path}/` : entry.path,
		);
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
	// Phase 1 — these requests are independent, so fire them all at once.
	// Promise.all runs them concurrently and waits for all to resolve.
	const [metadata, languages, readme, contributing, issuesRaw, prsRaw] = await Promise.all([
		githubGet<{
			description: string | null;
			stargazers_count: number;
			topics: string[];
			default_branch: string;
			pushed_at: string;
		}>(`/repos/${owner}/${repo}`, token),
		githubGet<Record<string, number>>(
			`/repos/${owner}/${repo}/languages`,
			token,
		),
		fetchReadme(owner, repo, token),
		fetchFileContent(owner, repo, 'CONTRIBUTING.md', token),
		githubGet<Array<{
			title: string;
			labels: Array<{name: string}>;
			pull_request?: unknown;
		}>>(`/repos/${owner}/${repo}/issues?state=all&sort=updated&per_page=20`, token),
		githubGet<Array<{
			title: string;
			body: string | null;
		}>>(`/repos/${owner}/${repo}/pulls?state=all&sort=updated&per_page=15`, token),
	]);

	// Filter out PRs from the issues endpoint and extract label names
	const recentIssues = issuesRaw
		.filter((i) => !i.pull_request)
		.map((i) => ({
			title: i.title,
			labels: i.labels.map((l) => l.name),
		}));

	// Trim PR bodies to keep token count reasonable
	const recentPRs = prsRaw.map((pr) => ({
		title: pr.title,
		body: pr.body ? truncate(pr.body, 200) : '',
	}));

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
		pushedAt: metadata.pushed_at,
		languages,
		readme,
		contributing,
		dependencyFile,
		tree,
		recentIssues,
		recentPRs,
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

const MAX_README_LENGTH = 6000;
const MAX_CONTRIBUTING_LENGTH = 2000;
const MAX_TREE_ENTRIES = 100;

function truncate(text: string, limit: number): string {
	if (text.length <= limit) return text;
	return text.slice(0, limit) + '\n\n[truncated]';
}

// Extracts just the dependency names from known file formats,
// dropping versions, scripts, metadata, and other noise.
function trimDependencyFile(name: string, content: string): string {
	if (name === 'package.json') {
		try {
			const pkg = JSON.parse(content) as Record<string, unknown>;
			const deps = Object.keys((pkg['dependencies'] as Record<string, unknown>) ?? {});
			const devDeps = Object.keys((pkg['devDependencies'] as Record<string, unknown>) ?? {});
			const lines: string[] = [];
			if (deps.length > 0) lines.push(`Dependencies: ${deps.join(', ')}`);
			if (devDeps.length > 0) lines.push(`Dev dependencies: ${devDeps.join(', ')}`);
			return lines.length > 0 ? lines.join('\n') : 'No dependencies listed.';
		} catch {
			return truncate(content, 2000);
		}
	}

	if (name === 'Cargo.toml' || name === 'go.mod' || name === 'pyproject.toml'
		|| name === 'requirements.txt' || name === 'Gemfile'
		|| name === 'composer.json') {
		return truncate(content, 2000);
	}

	// XML-based (pom.xml, build.gradle) — just truncate
	return truncate(content, 2000);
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
	sections.push(`Last commit: ${data.pushedAt.split('T')[0]}`);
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

	// README — truncated to keep input tokens down
	if (data.readme) {
		sections.push('\n## README.md\n');
		sections.push(truncate(data.readme, MAX_README_LENGTH));
	} else {
		sections.push('\n## README.md\n');
		sections.push('_No README found._');
	}

	// CONTRIBUTING — truncated
	if (data.contributing) {
		sections.push('\n## CONTRIBUTING.md\n');
		sections.push(truncate(data.contributing, MAX_CONTRIBUTING_LENGTH));
	} else {
		sections.push('\n## CONTRIBUTING.md\n');
		sections.push('_No CONTRIBUTING.md found._');
	}

	// Dependency file — trimmed to just dependency names where possible
	if (data.dependencyFile) {
		sections.push(`\n## ${data.dependencyFile.name}\n`);
		sections.push(trimDependencyFile(data.dependencyFile.name, data.dependencyFile.content));
	} else {
		sections.push('\n## Dependency File\n');
		sections.push('_No recognized dependency file found._');
	}

	// Directory structure (two levels deep, capped to avoid blowing
	// the local model's context window on large repos)
	sections.push('\n## Directory Structure\n');
	if (data.tree.length > MAX_TREE_ENTRIES) {
		sections.push(data.tree.slice(0, MAX_TREE_ENTRIES).join('\n'));
		sections.push(`\n\n[truncated — ${data.tree.length - MAX_TREE_ENTRIES} more entries]`);
	} else {
		sections.push(data.tree.join('\n'));
	}

	// Recent issues — titles and labels reveal active knowledge domains
	if (data.recentIssues.length > 0) {
		sections.push('\n## Recent Issues\n');
		const issueLines = data.recentIssues.map((i) => {
			const labelStr = i.labels.length > 0 ? ` [${i.labels.join(', ')}]` : '';
			return `- ${i.title}${labelStr}`;
		});
		sections.push(issueLines.join('\n'));
	}

	// Recent PRs — titles and descriptions reveal active work areas
	if (data.recentPRs.length > 0) {
		sections.push('\n## Recent Pull Requests\n');
		const prLines = data.recentPRs.map((pr) => {
			if (pr.body) {
				return `- ${pr.title}\n  ${pr.body}`;
			}
			return `- ${pr.title}`;
		});
		sections.push(prLines.join('\n'));
	}

	return sections.join('\n');
}
