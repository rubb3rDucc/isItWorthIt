/**
 * Temporary test script — validates the GitHub API client in isolation.
 * Run: pnpm build && node dist/test-github.js
 * With LLM analysis: pnpm build && node dist/test-github.js --analyze
 * Delete once we're satisfied with the integration.
 */

import {loadConfig} from './utils/config.js';
import {fetchRepoData, formatRepoData, GitHubApiError} from './utils/github-api.js';
import {analyzeRepo} from './utils/ollama.js';

const TEST_OWNER = 'sindresorhus';
const TEST_REPO = 'p-map';

async function main() {
	console.log('--- GitHub API Client Test ---\n');

	// Step 1: Load config and check for token
	const config = await loadConfig();
	if (!config.githubToken) {
		console.error(
			'No GitHub token found. Add one to ~/.config/reporadar/config.json:\n' +
				'  { "githubToken": "ghp_..." }',
		);
		process.exit(1);
	}

	console.log(`Token loaded (${config.githubToken.slice(0, 7)}...)\n`);

	// Step 2: Fetch repo data
	console.log(`Fetching data for ${TEST_OWNER}/${TEST_REPO}...\n`);
	const data = await fetchRepoData(TEST_OWNER, TEST_REPO, config.githubToken);

	// Step 3: Print raw data (truncate readme/contributing for readability)
	console.log('--- Raw GitHubRepoData ---\n');
	const preview = {
		...data,
		readme: data.readme
			? `${data.readme.slice(0, 200)}... (${data.readme.length} chars)`
			: null,
		contributing: data.contributing
			? `${data.contributing.slice(0, 200)}... (${data.contributing.length} chars)`
			: null,
		dependencyFile: data.dependencyFile
			? {
					name: data.dependencyFile.name,
					content: `${data.dependencyFile.content.slice(0, 200)}... (${data.dependencyFile.content.length} chars)`,
				}
			: null,
	};
	console.log(JSON.stringify(preview, null, 2));

	// Step 4: Print formatted string
	console.log('\n--- Formatted for LLM ---\n');
	const formatted = formatRepoData(data);
	console.log(formatted);

	// Step 5: Optionally run through LLM analysis
	if (process.argv.includes('--analyze')) {
		console.log('\n--- Running LLM Analysis ---\n');
		const analysis = await analyzeRepo(formatted, config);
		console.log(JSON.stringify(analysis, null, 2));
	}
}

main().catch((error: unknown) => {
	if (error instanceof GitHubApiError) {
		console.error(`GitHub API Error (${error.statusCode}): ${error.message}`);
	} else {
		console.error('Error:', error);
	}

	process.exit(1);
});
