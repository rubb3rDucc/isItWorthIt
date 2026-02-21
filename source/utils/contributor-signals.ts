import type {ContributorSignals, ContributorMetrics} from '../types.js';
import {githubGet} from './github-api.js';

type CommunityProfileResponse = {
	health_percentage: number;
	files: {
		code_of_conduct: {url: string} | null;
		issue_template: {url: string} | null;
		pull_request_template: {url: string} | null;
	};
};

type CommitActivityResponse = Array<{week: number; total: number}>;

type IssueResponse = Array<{
	created_at: string;
	closed_at: string;
	pull_request?: unknown;
}>;

type SearchResponse = {total_count: number};

type PRResponse = Array<{
	number: number;
	created_at: string;
	merged_at: string | null;
	author_association: string;
}>;

type ContributorResponse = Array<{contributions: number}>;

type ReleaseResponse = Array<{published_at: string}>;

type PRCommentResponse = Array<{
	body: string;
	author_association: string;
}>;

async function safeFetch<T>(
	path: string,
	token: string,
): Promise<T | null> {
	try {
		return await githubGet<T>(path, token);
	} catch {
		return null;
	}
}

export async function fetchContributorSignals(
	owner: string,
	repo: string,
	token: string,
): Promise<ContributorSignals> {
	// Phase A: 8 parallel requests
	const [
		communityProfile,
		commitActivity,
		closedIssuesRaw,
		goodFirstIssueSearch,
		helpWantedSearch,
		closedPRs,
		contributors,
		releases,
	] = await Promise.all([
		safeFetch<CommunityProfileResponse>(
			`/repos/${owner}/${repo}/community/profile`,
			token,
		),
		safeFetch<CommitActivityResponse>(
			`/repos/${owner}/${repo}/stats/commit_activity`,
			token,
		),
		safeFetch<IssueResponse>(
			`/repos/${owner}/${repo}/issues?state=closed&sort=updated&per_page=30`,
			token,
		),
		safeFetch<SearchResponse>(
			`/search/issues?q=repo:${owner}/${repo}+label:"good first issue"+state:open`,
			token,
		),
		safeFetch<SearchResponse>(
			`/search/issues?q=repo:${owner}/${repo}+label:"help wanted"+state:open`,
			token,
		),
		safeFetch<PRResponse>(
			`/repos/${owner}/${repo}/pulls?state=closed&sort=updated&per_page=30`,
			token,
		),
		safeFetch<ContributorResponse>(
			`/repos/${owner}/${repo}/contributors?per_page=10`,
			token,
		),
		safeFetch<ReleaseResponse>(
			`/repos/${owner}/${repo}/releases?per_page=10`,
			token,
		),
	]);

	// GitHub returns 202 with a non-array body when stats are still computing.
	// Treat non-array responses as null.
	const validCommitActivity = Array.isArray(commitActivity) ? commitActivity : null;

	// Filter out pull requests from closed issues (GitHub issues API includes PRs)
	const closedIssues = closedIssuesRaw
		? closedIssuesRaw
				.filter((i) => !i.pull_request)
				.map((i) => ({created_at: i.created_at, closed_at: i.closed_at}))
		: null;

	// Phase B: Fetch review comments from first-timer merged PRs
	let firstTimerPRComments: string[] | null = null;

	if (closedPRs) {
		const firstTimerMerged = closedPRs
			.filter(
				(pr) =>
					pr.merged_at !== null &&
					(pr.author_association === 'FIRST_TIMER' ||
						pr.author_association === 'FIRST_TIME_CONTRIBUTOR'),
			)
			.slice(0, 3);

		if (firstTimerMerged.length > 0) {
			const commentResults = await Promise.all(
				firstTimerMerged.map((pr) =>
					safeFetch<PRCommentResponse>(
						`/repos/${owner}/${repo}/pulls/${pr.number}/comments`,
						token,
					),
				),
			);

			const maintainerAssociations = new Set([
				'OWNER',
				'MEMBER',
				'COLLABORATOR',
			]);

			firstTimerPRComments = commentResults
				.filter((r): r is PRCommentResponse => r !== null)
				.flat()
				.filter((c) => maintainerAssociations.has(c.author_association))
				.map((c) => c.body)
				.slice(0, 10);

			if (firstTimerPRComments.length === 0) {
				firstTimerPRComments = null;
			}
		}
	}

	return {
		communityProfile,
		commitActivity: validCommitActivity,
		closedIssues,
		goodFirstIssueCount: goodFirstIssueSearch?.total_count ?? null,
		helpWantedCount: helpWantedSearch?.total_count ?? null,
		closedPRs,
		contributors,
		releases,
		firstTimerPRComments,
	};
}

export function formatContributorContext(
	metrics: ContributorMetrics,
	prComments: string[] | null,
): string {
	const sections: string[] = [];

	sections.push('\n## Contributor Friendliness Metrics\n');

	// Activity
	const activityLines: string[] = [];
	if (metrics.commitTrend !== null)
		activityLines.push(`- Commit trend: ${metrics.commitTrend}`);
	if (metrics.weeklyCommitAverage !== null)
		activityLines.push(
			`- Average commits/week: ${metrics.weeklyCommitAverage}`,
		);
	if (metrics.releaseCadenceDays !== null)
		activityLines.push(
			`- Release cadence: every ~${metrics.releaseCadenceDays} days`,
		);
	if (metrics.lastReleaseDate !== null)
		activityLines.push(`- Last release: ${metrics.lastReleaseDate}`);
	if (activityLines.length > 0) {
		sections.push('### Project Activity');
		sections.push(activityLines.join('\n'));
	}

	// Responsiveness
	const responsLines: string[] = [];
	if (metrics.medianIssueCloseTimeDays !== null)
		responsLines.push(
			`- Median issue close time: ${metrics.medianIssueCloseTimeDays} days`,
		);
	if (metrics.medianPRMergeTimeDays !== null)
		responsLines.push(
			`- Median PR merge time: ${metrics.medianPRMergeTimeDays} days`,
		);
	if (metrics.prMergeRate !== null)
		responsLines.push(`- PR merge rate: ${metrics.prMergeRate}%`);
	if (responsLines.length > 0) {
		sections.push('\n### Maintainer Responsiveness');
		sections.push(responsLines.join('\n'));
	}

	// Newcomer
	const newcomerLines: string[] = [];
	if (metrics.firstTimerPRsTotal !== null && metrics.firstTimerPRsTotal > 0)
		newcomerLines.push(
			`- First-timer PRs merged: ${metrics.firstTimerPRsMerged}/${metrics.firstTimerPRsTotal}`,
		);
	if (metrics.goodFirstIssueCount !== null)
		newcomerLines.push(
			`- Open "good first issue" labels: ${metrics.goodFirstIssueCount}`,
		);
	if (metrics.helpWantedCount !== null)
		newcomerLines.push(
			`- Open "help wanted" labels: ${metrics.helpWantedCount}`,
		);
	if (newcomerLines.length > 0) {
		sections.push('\n### Newcomer Welcome');
		sections.push(newcomerLines.join('\n'));
	}

	// Community
	const communityLines: string[] = [];
	if (metrics.totalContributors !== null)
		communityLines.push(
			`- Contributors (top): ${metrics.totalContributors}`,
		);
	if (metrics.topContributorSharePercent !== null)
		communityLines.push(
			`- Top contributor share of top-10 commits: ${metrics.topContributorSharePercent}%`,
		);
	if (metrics.communityHealthPercent !== null)
		communityLines.push(
			`- Community health score: ${metrics.communityHealthPercent}%`,
		);
	if (metrics.hasCodeOfConduct !== null)
		communityLines.push(
			`- Code of conduct: ${metrics.hasCodeOfConduct ? 'yes' : 'no'}`,
		);
	if (metrics.hasIssueTemplate !== null)
		communityLines.push(
			`- Issue template: ${metrics.hasIssueTemplate ? 'yes' : 'no'}`,
		);
	if (metrics.hasPullRequestTemplate !== null)
		communityLines.push(
			`- PR template: ${metrics.hasPullRequestTemplate ? 'yes' : 'no'}`,
		);
	if (communityLines.length > 0) {
		sections.push('\n### Community Structure');
		sections.push(communityLines.join('\n'));
	}

	// PR review comments from first-timer PRs
	if (prComments && prComments.length > 0) {
		sections.push('\n### Sample Maintainer Feedback on First-Timer PRs');
		for (const comment of prComments.slice(0, 5)) {
			const truncated =
				comment.length > 500 ? comment.slice(0, 500) + '...' : comment;
			sections.push(`> ${truncated.replace(/\n/g, '\n> ')}`);
		}
	}

	return sections.join('\n');
}
