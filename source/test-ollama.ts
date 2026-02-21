/**
 * Temporary test script — validates the Ollama client in isolation.
 * Run: pnpm build && node dist/test-ollama.js
 * Delete once we're satisfied with the integration.
 */

import {loadConfig} from './utils/config.js';
import {checkConnection, getModel, analyzeRepo} from './utils/ollama.js';

const MOCK_REPO_DATA = `
# README.md

## fastify-auth

A plugin for Fastify that adds authentication support. Built on top of Fastify's hook system.

### Features
- Multiple auth strategies (JWT, OAuth2, API key)
- Composable — combine strategies with AND/OR logic
- TypeScript-first with full type inference

### Getting Started

\`\`\`bash
npm install fastify-auth
\`\`\`

### Usage

\`\`\`typescript
import Fastify from 'fastify';
import fastifyAuth from 'fastify-auth';

const app = Fastify();
app.register(fastifyAuth);
\`\`\`

---

# package.json

{
  "name": "fastify-auth",
  "version": "5.2.0",
  "dependencies": {
    "fastify-plugin": "^5.0.0"
  },
  "devDependencies": {
    "fastify": "^5.0.0",
    "typescript": "^5.6.0",
    "vitest": "^3.0.0",
    "@types/node": "^22.0.0",
    "eslint": "^9.0.0"
  },
  "scripts": {
    "build": "tsc",
    "test": "vitest run",
    "lint": "eslint ."
  }
}

---

# CONTRIBUTING.md

## How to contribute

1. Fork the repo
2. Create a branch
3. Run \`npm install\` and \`npm test\`
4. Submit a PR

Please add tests for new features. We use Vitest.
`;

async function main() {
	console.log('--- Ollama Client Test ---\n');

	// Step 1: Check connection
	console.log('Checking Ollama connection...');
	const connected = await checkConnection();
	if (!connected) {
		console.error(
			'Could not connect to Ollama. Is it running? (ollama serve)',
		);
		process.exit(1);
	}
	console.log('Connected to Ollama.\n');

	// Step 2: Load config and show model
	const config = await loadConfig();
	const model = getModel(config);
	console.log(`Using model: ${model}\n`);

	// Step 3: Analyze mock repo
	console.log('Sending mock repo data for analysis...\n');
	const analysis = await analyzeRepo(MOCK_REPO_DATA, config);

	// Step 4: Print result
	console.log('--- Analysis Result ---\n');
	console.log(JSON.stringify(analysis, null, 2));
}

main().catch((error: unknown) => {
	console.error('Error:', error);
	process.exit(1);
});
