import React from 'react';
import {Box, Text, useInput} from 'ink';
import type {RepoAnalysis, ContributorMetrics, PlatformSignals} from '../types.js';
import StatusBar from '../components/StatusBar.js';

type Props = {
	owner: string;
	repo: string;
	analysis: RepoAnalysis;
	metrics: ContributorMetrics | null;
	platformSignals: PlatformSignals;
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

function trendColor(trend: string): string {
	switch (trend) {
		case 'rising':
			return 'green';
		case 'stable':
			return 'yellow';
		case 'declining':
			return 'red';
		case 'inactive':
			return 'red';
		default:
			return 'white';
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

function MetricRow({label, value, suffix}: {label: string; value: string | number | null; suffix?: string}) {
	if (value === null) return null;
	return (
		<Text>  {label}: {value}{suffix ? ` ${suffix}` : ''}</Text>
	);
}

function CheckRow({label, value}: {label: string; value: boolean | null}) {
	if (value === null) return null;
	return (
		<Text>  {value ? '\u2713' : '\u2717'} {label}</Text>
	);
}

export default function RepoAnalysisScreen({owner, repo, analysis, metrics, platformSignals, onBack}: Props) {
	useInput((input, key) => {
		if (input === 'q' || key.escape) {
			onBack();
		}
	});

	const hasActivity = metrics && (
		metrics.commitTrend !== null ||
		metrics.weeklyCommitAverage !== null ||
		metrics.releaseCadenceDays !== null ||
		metrics.lastReleaseDate !== null
	);

	const hasResponsiveness = metrics && (
		metrics.medianIssueCloseTimeDays !== null ||
		metrics.medianPRMergeTimeDays !== null ||
		metrics.prMergeRate !== null
	);

	const hasNewcomer = metrics && (
		(metrics.firstTimerPRsTotal !== null && metrics.firstTimerPRsTotal > 0) ||
		metrics.goodFirstIssueCount !== null ||
		metrics.helpWantedCount !== null
	);

	const hasCommunity = metrics && (
		metrics.totalContributors !== null ||
		metrics.topContributorSharePercent !== null ||
		metrics.communityHealthPercent !== null ||
		metrics.hasCodeOfConduct !== null ||
		metrics.hasIssueTemplate !== null ||
		metrics.hasPullRequestTemplate !== null
	);

	return (
		<Box flexDirection="column">
			<Box flexDirection="column" borderStyle="round" paddingX={1} gap={1}>
				<Text bold>{owner}/{repo}</Text>

				<Section title="Summary">
					<Text>{analysis.summary}</Text>
				</Section>

				<Section title="Languages">
					<BulletList items={analysis.languages} />
				</Section>

				<Section title="Frameworks & Tools">
					<BulletList items={
					[...analysis.frameworks, ...analysis.tools].filter(
						(item, index, arr) =>
							arr.findIndex(other => other.toLowerCase() === item.toLowerCase()) === index
					)
				}/>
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

				{(platformSignals.windows.length > 0 || platformSignals.macos.length > 0 || platformSignals.linux.length > 0 || platformSignals.unix.length > 0 || platformSignals.crossPlatform.length > 0 || analysis.platformCompatibility !== '') && (
					<Section title="Platform Compatibility">
						<Box flexDirection="column">
							{platformSignals.windows.length > 0 && (
								<Text>  Windows: {platformSignals.windows.join(', ')}</Text>
							)}
							{platformSignals.macos.length > 0 && (
								<Text>  macOS/iOS: {platformSignals.macos.join(', ')}</Text>
							)}
							{platformSignals.linux.length > 0 && (
								<Text>  Linux: {platformSignals.linux.join(', ')}</Text>
							)}
							{platformSignals.unix.length > 0 && (
								<Text>  Unix: {platformSignals.unix.join(', ')}</Text>
							)}
							{platformSignals.crossPlatform.length > 0 && (
								<Text>  Cross-platform: {platformSignals.crossPlatform.join(', ')}</Text>
							)}
							{analysis.platformCompatibility !== '' && (
								<Text>  {analysis.platformCompatibility}</Text>
							)}
						</Box>
					</Section>
				)}

				{hasActivity && (
					<Section title="Project Activity">
						<Box flexDirection="column">
							{metrics.commitTrend !== null && (
								<Text>  Commit trend: <Text color={trendColor(metrics.commitTrend)}>{metrics.commitTrend}</Text></Text>
							)}
							<MetricRow label="Avg commits/week" value={metrics.weeklyCommitAverage} />
							<MetricRow label="Release cadence" value={metrics.releaseCadenceDays} suffix="days" />
							<MetricRow label="Last release" value={metrics.lastReleaseDate} />
						</Box>
					</Section>
				)}

				{hasResponsiveness && (
					<Section title="Maintainer Responsiveness">
						<Box flexDirection="column">
							<MetricRow label="Median issue close time" value={metrics.medianIssueCloseTimeDays} suffix="days" />
							<MetricRow label="Median PR merge time" value={metrics.medianPRMergeTimeDays} suffix="days" />
							<MetricRow label="PR merge rate" value={metrics.prMergeRate} suffix="%" />
						</Box>
					</Section>
				)}

				{hasNewcomer && (
					<Section title="Newcomer Welcome">
						<Box flexDirection="column">
							{metrics.firstTimerPRsTotal !== null && metrics.firstTimerPRsTotal > 0 && (
								<Text>  First-timer PRs merged: {metrics.firstTimerPRsMerged}/{metrics.firstTimerPRsTotal}</Text>
							)}
							<MetricRow label="Good first issues" value={metrics.goodFirstIssueCount} />
							<MetricRow label="Help wanted" value={metrics.helpWantedCount} />
						</Box>
					</Section>
				)}

				{hasCommunity && (
					<Section title="Community Structure">
						<Box flexDirection="column">
							<MetricRow label="Contributors (top)" value={metrics.totalContributors} />
							<MetricRow label="Top contributor share" value={metrics.topContributorSharePercent} suffix="%" />
							<MetricRow label="Community health" value={metrics.communityHealthPercent} suffix="%" />
							<CheckRow label="Code of conduct" value={metrics.hasCodeOfConduct} />
							<CheckRow label="Issue template" value={metrics.hasIssueTemplate} />
							<CheckRow label="PR template" value={metrics.hasPullRequestTemplate} />
						</Box>
					</Section>
				)}

				{analysis.mentoringSignal !== '' && (
					<Section title="Mentoring Quality">
						<Text>  {analysis.mentoringSignal}</Text>
					</Section>
				)}

				<Section title="Confidence">
					<Box gap={1}>
						<Text color={confidenceColor(analysis.confidence)}>
							{analysis.confidence.toUpperCase()}
						</Text>
						<Text dimColor>— {analysis.confidenceReason}</Text>
					</Box>
				</Section>
			</Box>

			<StatusBar bindings={[{key: 'q', label: 'back'}, {key: 'esc', label: 'back'}]} />
		</Box>
	);
}
