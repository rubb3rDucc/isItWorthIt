import React, {useState, useEffect} from 'react';
import {Text} from 'ink';
import type { AppState, ProfileSource, RepoQuery } from './types.js';
import {loadConfig, saveConfig} from './utils/config.js';
import TokenEntryScreen from './screens/TokenEntryScreen.js';
import ProfileSourceScreen from './screens/ProfileSourceScreen.js';
import QuestionnaireScreen from './screens/QuestionnaireScreen.js';
import MainScreen from './screens/MainScreen.js';

export default function App() {
	const [state, setState] = useState<AppState>({screen: 'loading'});

	useEffect(() => {
		loadConfig().then(config => {
			if (config.githubToken) {
				setState({screen: 'profileSourceSelection'});
			} else {
				setState({screen: 'tokenEntry'});
			}
		});
	}, []);

	const handleTokenComplete = async (token: string) => {
		await saveConfig({githubToken: token});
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

	const handleAnalyze = (_query: RepoQuery) => {
		// Analysis pipeline not built yet — the query is already saved to history
		// by MainScreen, so we just stay on the main screen.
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
			return <MainScreen onAnalyze={handleAnalyze} onProfile={handleProfile} />;
		}
	}
}
