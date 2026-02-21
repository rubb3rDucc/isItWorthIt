import type {ContributorSignals, ContributorMetrics} from '../types.js';

function computeCommitTrend(
	activity: Array<{week: number; total: number}>,
): 'rising' | 'stable' | 'declining' | 'inactive' {
	if (activity.length === 0) return 'inactive';

	const recent = activity.slice(-4);
	const previous = activity.slice(-16, -4);

	const recentAvg =
		recent.reduce((sum, w) => sum + w.total, 0) / recent.length;
	const previousAvg =
		previous.length > 0
			? previous.reduce((sum, w) => sum + w.total, 0) / previous.length
			: 0;

	if (recentAvg === 0 && previousAvg === 0) return 'inactive';
	if (previousAvg === 0) return 'rising';
	const ratio = recentAvg / previousAvg;
	if (ratio > 1.3) return 'rising';
	if (ratio < 0.7) return 'declining';
	return 'stable';
}

function computeWeeklyAverage(
	activity: Array<{week: number; total: number}>,
): number {
	if (activity.length === 0) return 0;
	const total = activity.reduce((sum, w) => sum + w.total, 0);
	return Math.round((total / activity.length) * 10) / 10;
}

function computeMedianDays(
	items: Array<{start: string; end: string}>,
): number | null {
	if (items.length === 0) return null;

	const diffs = items
		.map(({start, end}) => {
			const ms = new Date(end).getTime() - new Date(start).getTime();
			return ms / (1000 * 60 * 60 * 24);
		})
		.filter((d) => d >= 0)
		.sort((a, b) => a - b);

	if (diffs.length === 0) return null;

	const mid = Math.floor(diffs.length / 2);
	const median =
		diffs.length % 2 === 0
			? (diffs[mid - 1]! + diffs[mid]!) / 2
			: diffs[mid]!;

	return Math.round(median * 10) / 10;
}

function computePRMergeRate(
	prs: Array<{merged_at: string | null}>,
): number | null {
	if (prs.length === 0) return null;
	const merged = prs.filter((pr) => pr.merged_at !== null).length;
	return Math.round((merged / prs.length) * 100);
}

function computeFirstTimerStats(
	prs: Array<{merged_at: string | null; author_association: string}>,
): {merged: number; total: number} {
	const firstTimerPRs = prs.filter(
		(pr) =>
			pr.author_association === 'FIRST_TIMER' ||
			pr.author_association === 'FIRST_TIME_CONTRIBUTOR',
	);
	const merged = firstTimerPRs.filter((pr) => pr.merged_at !== null).length;
	return {merged, total: firstTimerPRs.length};
}

function computeReleaseCadence(
	releases: Array<{published_at: string}>,
): number | null {
	if (releases.length < 2) return null;

	const sorted = releases
		.map((r) => new Date(r.published_at).getTime())
		.sort((a, b) => b - a);

	let totalGap = 0;
	for (let i = 0; i < sorted.length - 1; i++) {
		totalGap += sorted[i]! - sorted[i + 1]!;
	}

	const avgMs = totalGap / (sorted.length - 1);
	return Math.round(avgMs / (1000 * 60 * 60 * 24));
}

function computeTopContributorShare(
	contributors: Array<{contributions: number}>,
): number | null {
	if (contributors.length === 0) return null;

	const topCommits = contributors[0]!.contributions;
	const totalTopTen = contributors.reduce(
		(sum, c) => sum + c.contributions,
		0,
	);

	if (totalTopTen === 0) return null;
	return Math.round((topCommits / totalTopTen) * 100);
}

export function computeMetrics(
	signals: ContributorSignals,
): ContributorMetrics {
	const commitTrend = signals.commitActivity
		? computeCommitTrend(signals.commitActivity)
		: null;

	const weeklyCommitAverage = signals.commitActivity
		? computeWeeklyAverage(signals.commitActivity)
		: null;

	const releaseCadenceDays = signals.releases
		? computeReleaseCadence(signals.releases)
		: null;

	const lastReleaseDate =
		signals.releases && signals.releases.length > 0
			? signals.releases[0]!.published_at.split('T')[0]!
			: null;

	const medianIssueCloseTimeDays = signals.closedIssues
		? computeMedianDays(
				signals.closedIssues.map((i) => ({
					start: i.created_at,
					end: i.closed_at,
				})),
			)
		: null;

	const medianPRMergeTimeDays = signals.closedPRs
		? computeMedianDays(
				signals.closedPRs
					.filter((pr) => pr.merged_at !== null)
					.map((pr) => ({
						start: pr.created_at,
						end: pr.merged_at!,
					})),
			)
		: null;

	const prMergeRate = signals.closedPRs
		? computePRMergeRate(signals.closedPRs)
		: null;

	const firstTimer = signals.closedPRs
		? computeFirstTimerStats(signals.closedPRs)
		: null;

	const topContributorSharePercent = signals.contributors
		? computeTopContributorShare(signals.contributors)
		: null;

	const totalContributors =
		signals.contributors !== null ? signals.contributors.length : null;

	return {
		commitTrend,
		weeklyCommitAverage,
		releaseCadenceDays,
		lastReleaseDate,
		medianIssueCloseTimeDays,
		medianPRMergeTimeDays,
		prMergeRate,
		firstTimerPRsMerged: firstTimer?.merged ?? null,
		firstTimerPRsTotal: firstTimer?.total ?? null,
		goodFirstIssueCount: signals.goodFirstIssueCount,
		helpWantedCount: signals.helpWantedCount,
		totalContributors,
		topContributorSharePercent,
		communityHealthPercent: signals.communityProfile?.health_percentage ?? null,
		hasCodeOfConduct:
			signals.communityProfile !== null
				? signals.communityProfile.files.code_of_conduct !== null
				: null,
		hasIssueTemplate:
			signals.communityProfile !== null
				? signals.communityProfile.files.issue_template !== null
				: null,
		hasPullRequestTemplate:
			signals.communityProfile !== null
				? signals.communityProfile.files.pull_request_template !== null
				: null,
	};
}
