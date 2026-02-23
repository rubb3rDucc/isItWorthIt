import React, {useState, useEffect} from 'react';
import {Box, Text} from 'ink';
import type {FetchProgress, FetchStep, StepStatus} from '../types.js';

const BALL_FRAMES = [
	'(o    )',
	'( o   )',
	'(  o  )',
	'(   o )',
	'(    o)',
	'(   o )',
	'(  o  )',
	'( o   )',
];

function BouncingBall() {
	const [frame, setFrame] = useState(0);

	useEffect(() => {
		const id = setInterval(() => {
			setFrame(f => (f + 1) % BALL_FRAMES.length);
		}, 120);
		return () => clearInterval(id);
	}, []);

	return <Text color="cyan">{BALL_FRAMES[frame]}</Text>;
}

const STEP_LABELS: Record<FetchStep, string> = {
	repoData: 'Fetch repo data',
	contributorSignals: 'Fetch contributor signals',
	computingMetrics: 'Compute metrics',
	analyzingLLM: 'Analyze with LLM',
};

function StepRow({step, status}: {step: FetchStep; status: StepStatus}) {
	if (status === 'done') {
		return (
			<Box gap={1}>
				<Text color="green">✓</Text>
				<Text>{STEP_LABELS[step]}</Text>
			</Box>
		);
	}

	if (status === 'active') {
		return (
			<Box gap={1}>
				<BouncingBall />
				<Text>{STEP_LABELS[step]}...</Text>
			</Box>
		);
	}

	return (
		<Box>
			<Text dimColor>         {STEP_LABELS[step]}</Text>
		</Box>
	);
}

const STEP_ORDER: FetchStep[] = [
	'repoData',
	'contributorSignals',
	'computingMetrics',
	'analyzingLLM',
];

type Props = {
	owner: string;
	repo: string;
	steps: FetchProgress;
};

export default function FetchingScreen({owner, repo, steps}: Props) {
	return (
		<Box flexDirection="column" padding={1} gap={1}>
			<Text bold color="cyan">
				{owner}/{repo}
			</Text>
			<Box flexDirection="column">
				{STEP_ORDER.map(step => (
					<StepRow key={step} step={step} status={steps[step]} />
				))}
			</Box>
		</Box>
	);
}
