import React, {useState, useEffect} from 'react';
import {Text} from 'ink';
import type { AppState, FetchProgress, ProfileSource, RepoQuery } from './types.js';
import {loadConfig, saveConfig} from './utils/config.js';
import {fetchRepoData, formatRepoData, GitHubApiError} from './utils/github-api.js';
import {analyzeRepo, checkConnection, estimateTokens, getModel, NUM_CTX} from './utils/ollama.js';
import {fetchContributorSignals, formatContributorContext} from './utils/contributor-signals.js';
import {computeMetrics} from './utils/metrics.js';
import {getUserPlatform, detectPlatformSignals, formatPlatformContext} from './utils/platform.js';
import TokenEntryScreen from './screens/TokenEntryScreen.js';
import ProfileSourceScreen from './screens/ProfileSourceScreen.js';
import QuestionnaireScreen from './screens/QuestionnaireScreen.js';
import MainScreen from './screens/MainScreen.js';
import FetchingScreen from './screens/FetchingScreen.js';
import RepoAnalysisScreen from './screens/RepoAnalysisScreen.js';
import LargeRepoWarningScreen from './screens/LargeRepoWarningScreen.js';
import SettingsScreen from './screens/SettingsScreen.js';

export default function App() {
	const [state, setState] = useState<AppState>({screen: 'loading'});

	useEffect(() => {
		loadConfig().then(config => {
			if (config.githubToken) {
				setState({screen: 'main'});
			} else {
				setState({screen: 'tokenEntry'});
			}
		});
	}, []);

	const handleTokenComplete = async (token: string) => {
		await saveConfig({githubToken: token, platform: process.platform, arch: process.arch});
		setState({screen: 'profileSourceSelection'});
	};

	const handleSourcesComplete = (sources: ProfileSource[]) => {
		if (sources.includes('questionnaire')) {
			setState({screen: 'questionnaire'});
		} else {
			setState({screen: 'main'});
		}
	};

	const handleProfile = () => {
		setState({screen: 'profileSourceSelection'});
	};

	const handleQuestionnaireComplete = (_answers: string[]) => {
		// Answers will be used for profile building in a later phase.
		setState({screen: 'main'});
	};

	const handleAnalyze = async (query: RepoQuery) => {
		const steps: FetchProgress = {
			repoData: 'active',
			contributorSignals: 'active',
			computingMetrics: 'pending',
			analyzingLLM: 'pending',
		};
		setState({screen: 'fetching', query, steps: {...steps}});

		try {
			const config = await loadConfig();
			if (!config.githubToken) {
				setState({screen: 'main', error: 'No GitHub token configured.'});
				return;
			}

			const [repoData, signals] = await Promise.all([
				fetchRepoData(query.owner, query.repo, config.githubToken),
				fetchContributorSignals(query.owner, query.repo, config.githubToken),
			]);

			steps.repoData = 'done';
			steps.contributorSignals = 'done';
			steps.computingMetrics = 'active';
			setState({screen: 'fetching', query, steps: {...steps}});

			const metrics = computeMetrics(signals);
			const userPlatform = getUserPlatform(config);
			const platformSignals = detectPlatformSignals(repoData.tree);
			const formatted = formatRepoData(repoData)
				+ formatContributorContext(metrics, signals.firstTimerPRComments)
				+ '\n\n' + formatPlatformContext(platformSignals, userPlatform);

			steps.computingMetrics = 'done';
			setState({screen: 'fetching', query, steps: {...steps}});

			const estimatedTokens = estimateTokens(formatted);
			const warningThreshold = Math.floor(NUM_CTX * 0.75);
			if (estimatedTokens > warningThreshold) {
				setState({
					screen: 'largeRepoWarning',
					query,
					formattedData: formatted,
					estimatedTokens,
					contextWindow: NUM_CTX,
					modelName: getModel(config),
				});
				return;
			}

			steps.analyzingLLM = 'active';
			setState({screen: 'fetching', query, steps: {...steps}});

			const connected = await checkConnection();
			if (!connected) {
				setState({screen: 'main', error: 'Cannot connect to Ollama. Is it running?'});
				return;
			}

			const analysis = await analyzeRepo(formatted, config);

			// Override languages with GitHub's authoritative data rather than
			// trusting the LLM to re-derive it from the formatted text.
			const totalBytes = Object.values(repoData.languages).reduce((sum, b) => sum + b, 0);
			if (totalBytes > 0) {
				analysis.languages = Object.entries(repoData.languages)
					.sort(([, a], [, b]) => b - a)
					.map(([lang, bytes]) => {
						const pct = ((bytes / totalBytes) * 100).toFixed(1);
						return `${lang} (${pct}%)`;
					});
			}

			setState({screen: 'analysis', query, analysis, metrics, platformSignals});
		} catch (error) {
			const message =
				error instanceof GitHubApiError
					? error.message
					: error instanceof Error
						? error.message
						: 'An unknown error occurred.';
			setState({screen: 'main', error: message});
		}
	};

	const handleLargeRepoConfirm = async (formattedData: string, query: RepoQuery) => {
		const steps: FetchProgress = {
			repoData: 'done',
			contributorSignals: 'done',
			computingMetrics: 'done',
			analyzingLLM: 'active',
		};
		setState({screen: 'fetching', query, steps});

		try {
			const config = await loadConfig();
			const connected = await checkConnection();
			if (!connected) {
				setState({screen: 'main', error: 'Cannot connect to Ollama. Is it running?'});
				return;
			}

			const analysis = await analyzeRepo(formattedData, config);

			const repoData = await fetchRepoData(query.owner, query.repo, config.githubToken!);
			const totalBytes = Object.values(repoData.languages).reduce((sum, b) => sum + b, 0);
			if (totalBytes > 0) {
				analysis.languages = Object.entries(repoData.languages)
					.sort(([, a], [, b]) => b - a)
					.map(([lang, bytes]) => {
						const pct = ((bytes / totalBytes) * 100).toFixed(1);
						return `${lang} (${pct}%)`;
					});
			}

			const platformSignals = detectPlatformSignals(repoData.tree);
			const signals = await fetchContributorSignals(query.owner, query.repo, config.githubToken!);
			const metrics = computeMetrics(signals);

			setState({screen: 'analysis', query, analysis, metrics, platformSignals});
		} catch (error) {
			const message =
				error instanceof GitHubApiError
					? error.message
					: error instanceof Error
						? error.message
						: 'An unknown error occurred.';
			setState({screen: 'main', error: message});
		}
	};

	switch (state.screen) {
		case 'loading': {
			return <Text dimColor>Loading…</Text>;
		}

		case 'tokenEntry': {
			return <TokenEntryScreen onComplete={handleTokenComplete} />;
		}

		case 'profileSourceSelection': {
			return <ProfileSourceScreen onComplete={handleSourcesComplete} />;
		}

		case 'questionnaire': {
			return (
				<QuestionnaireScreen onComplete={handleQuestionnaireComplete} />
			);
		}

		case 'main': {
			return (
				<MainScreen
					onAnalyze={handleAnalyze}
					onProfile={handleProfile}
					onSettings={() => setState({ screen: 'settings' })}
					initialError={state.error}
				/>
			);
		}

		case 'fetching': {
			return (
				<FetchingScreen
					owner={state.query.owner}
					repo={state.query.repo}
					steps={state.steps}
				/>
			);
		}

		case 'largeRepoWarning': {
			return (
				<LargeRepoWarningScreen
					query={state.query}
					estimatedTokens={state.estimatedTokens}
					contextWindow={state.contextWindow}
					modelName={state.modelName}
					onConfirm={() => handleLargeRepoConfirm(state.formattedData, state.query)}
					onCancel={() => setState({screen: 'main'})}
				/>
			);
		}

		case 'settings': {
			return (
				<SettingsScreen onBack={() => setState({ screen: 'main' })} />
			);
		}

		case 'analysis': {
			return (
				<RepoAnalysisScreen
					owner={state.query.owner}
					repo={state.query.repo}
					analysis={state.analysis}
					metrics={state.metrics}
					platformSignals={state.platformSignals}
					onBack={() => setState({screen: 'main'})}
				/>
			);
		}
	}
}
