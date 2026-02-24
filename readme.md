# still working on a name

A local TUI tool that analyzes an open source GitHub repo and tells you what you'd need to know to contribute to it.
![demo of program](demo.gif)

## what it does

Paste a GitHub repo URL and RepoRadar fetches the repo's README, CONTRIBUTING guide, dependency files, issue labels, recent PRs, contributor activity, and more. It runs a local LLM analysis and produces a structured report covering:

- What the project is and does
- Languages, frameworks, and tools used
- Knowledge prerequisites for contributing
- How to set up the project locally (inferred from tooling even when docs are thin)
- Platform compatibility (macOS, Linux, Windows)
- Project health: commit trends, release cadence, PR merge rate, issue close time
- Newcomer signals: good-first-issue count, first-timer PR acceptance rate
- Community structure: contributor concentration, code of conduct, templates
- Confidence level -low-documentation repos get an honest low-confidence rating, not fabricated certainty

## requirements

- Node.js >= 20
- [Ollama](https://ollama.com) running locally with a model pulled (default: `gemma3:4b`). Can be changed in the setting menu.
- A GitHub personal access token (for the 5000 req/hour authenticated rate limit)

## setup

```sh
pnpm install
pnpm build
pnpm start
```

On first run you'll be prompted for your GitHub token, stored at `~/.config/reporadar/config.json`. After that you land on the main screen.

## usage

Enter a GitHub repo URL or `owner/repo` shorthand and press Enter. RepoRadar will:

1. Fetch repo data and contributor signals from the GitHub API in parallel
2. Compute activity and health metrics
3. Send the formatted context to Ollama for LLM analysis
4. Display the full report

If the repo's data exceeds 75% of the model's context window you'll see a warning before the LLM step so you can decide whether to proceed.

**Keybindings -main screen:**

|Key|Action|
|---|------|
|Enter|Analyze repo|
|`p`|Profile setup|
|`s`|Settings|
|`q`|Quit|

**Analysis screen:** `q` or Escape to go back.

## settings

Press `s` from the main screen. You can update your GitHub token, switch the Ollama model, or toggle skip-profile-analysis mode. Navigate with `j`/`k` or arrow keys, Enter to edit.

## changing the model

The default model is `gemma3:4b`. To use something larger:

```sh
ollama pull qwen2.5:14b
```

Then set `Ollama Model` to `qwen2.5:14b` in the settings screen, or edit `~/.config/reporadar/config.json` directly.

## config and data

All data is stored locally:

- `~/.config/reporadar/config.json` -GitHub token, model preference, platform overrides
- `~/.config/reporadar/history.json` -query history shown on the main screen

No raw repo content is retained after a session.

## tech stack

- TypeScript
- [Ink](https://github.com/vadimdemedes/ink) -React-based TUI framework
- [Ollama](https://ollama.com) -local LLM inference
- GitHub REST API

## license

MIT