import React from 'react';
import {Box, Text, useInput} from 'ink';
import type {RepoAnalysis} from '../types.js';

type Props = {
	owner: string;
	repo: string;
	analysis: RepoAnalysis;
	onBack: () => void;
};

function confidenceColor(level: 'low' | 'medium' | 'high'): string {
	switch (level) {
		case 'high':
			return 'green';
		case 'medium':
			return 'yellow';
		case 'low':
			return 'red';
	}
}

function Section({title, children}: {title: string; children: React.ReactNode}) {
	return (
		<Box flexDirection="column">
			<Text bold color="cyan">
				{title}
			</Text>
			{children}
		</Box>
	);
}

function BulletList({items}: {items: string[]}) {
	if (items.length === 0) {
		return <Text dimColor>None detected.</Text>;
	}

	return (
		<Box flexDirection="column">
			{items.map((item, i) => (
				<Text key={i}>  - {item}</Text>
			))}
		</Box>
	);
}

export default function RepoAnalysisScreen({owner, repo, analysis, onBack}: Props) {
	useInput((input, key) => {
		if (input === 'q' || key.escape) {
			onBack();
		}
	});

	return (
		<Box flexDirection="column" padding={1} gap={1}>
			<Box justifyContent="space-between">
				<Text bold>
					{owner}/{repo}
				</Text>
				<Text dimColor>[q] Back</Text>
			</Box>

			<Section title="Summary">
				<Text>{analysis.summary}</Text>
			</Section>

			<Section title="Languages">
				<BulletList items={analysis.languages} />
			</Section>

			<Section title="Frameworks & Tools">
				<BulletList items={[...analysis.frameworks, ...analysis.tools]} />
			</Section>

			<Section title="Domain">
				<Text>  {analysis.domain}</Text>
			</Section>

			<Section title="Prerequisites">
				<BulletList items={analysis.prerequisites} />
			</Section>

			<Section title="Setup Steps">
				{analysis.setupSteps.length === 0 ? (
					<Text dimColor>None detected.</Text>
				) : (
					<Box flexDirection="column">
						{analysis.setupSteps.map((step, i) => (
							<Text key={i}>  {i + 1}. {step}</Text>
						))}
					</Box>
				)}
			</Section>

			<Section title="Approachability Signals">
				<BulletList items={analysis.approachabilitySignals} />
			</Section>

			<Section title="Confidence">
				<Box gap={1}>
					<Text color={confidenceColor(analysis.confidence)}>
						{analysis.confidence.toUpperCase()}
					</Text>
					<Text dimColor>— {analysis.confidenceReason}</Text>
				</Box>
			</Section>
		</Box>
	);
}
