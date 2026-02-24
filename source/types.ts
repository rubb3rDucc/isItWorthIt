export type ProfileSource =
	| 'github'
	| 'localDirectory'
	| 'questionnaire'
	| 'resume'
	| 'plainText';

export type Config = {
	githubToken?: string;
	ollamaModel?: string;
	platform?: string; // e.g. 'darwin', 'linux', 'win32' — override for auto-detected
	arch?: string; // e.g. 'arm64', 'x64' — override for auto-detected
	skipProfileAnalysis?: boolean;
};

export type UserPlatform = {
	os: string;
	arch: string;
	label: string; // human-readable, e.g. "macOS ARM64"
};

export type PlatformSignals = {
	windows: string[];
	macos: string[];
	linux: string[];
	unix: string[];
	crossPlatform: string[];
};

export type QuestionnaireAnswer = {
	question: string;
	answer: string;
};

export type RepoQuery = {
	url: string;
	owner: string;
	repo: string;
	timestamp: string; // ISO 8601
};

export type RepoAnalysis = {
	summary: string;
	languages: string[];
	frameworks: string[];
	tools: string[];
	domain: string;
	prerequisites: string[];
	setupSteps: string[];
	approachabilitySignals: string[];
	confidence: 'low' | 'medium' | 'high';
	confidenceReason: string;
	mentoringSignal: string;
	platformCompatibility: string;
};

export type ContributorSignals = {
	communityProfile: {
		health_percentage: number;
		files: {
			code_of_conduct: {url: string} | null;
			issue_template: {url: string} | null;
			pull_request_template: {url: string} | null;
		};
	} | null;
	commitActivity: Array<{week: number; total: number}> | null;
	closedIssues: Array<{created_at: string; closed_at: string}> | null;
	goodFirstIssueCount: number | null;
	helpWantedCount: number | null;
	closedPRs: Array<{
		number: number;
		created_at: string;
		merged_at: string | null;
		author_association: string;
	}> | null;
	contributors: Array<{contributions: number}> | null;
	releases: Array<{published_at: string}> | null;
	firstTimerPRComments: string[] | null;
};

export type ContributorMetrics = {
	commitTrend: 'rising' | 'stable' | 'declining' | 'inactive' | null;
	weeklyCommitAverage: number | null;
	releaseCadenceDays: number | null;
	lastReleaseDate: string | null;
	medianIssueCloseTimeDays: number | null;
	medianPRMergeTimeDays: number | null;
	prMergeRate: number | null;
	firstTimerPRsMerged: number | null;
	firstTimerPRsTotal: number | null;
	goodFirstIssueCount: number | null;
	helpWantedCount: number | null;
	totalContributors: number | null;
	topContributorSharePercent: number | null;
	communityHealthPercent: number | null;
	hasCodeOfConduct: boolean | null;
	hasIssueTemplate: boolean | null;
	hasPullRequestTemplate: boolean | null;
};

export type GitHubRepoData = {
	owner: string;
	repo: string;
	description: string;
	stars: number;
	topics: string[];
	defaultBranch: string;
	languages: Record<string, number>; // language name → byte count
	readme: string | null; // null = checked, doesn't exist
	contributing: string | null; // null = checked, doesn't exist
	dependencyFile: {name: string; content: string} | null;
	tree: string[]; // file/directory paths, two levels deep
	pushedAt: string; // ISO 8601 timestamp of last push
	recentIssues: Array<{title: string; labels: string[]}>;
	recentPRs: Array<{title: string; body: string}>;
};

export type FetchStep = 'repoData' | 'contributorSignals' | 'computingMetrics' | 'analyzingLLM';
export type StepStatus = 'pending' | 'active' | 'done';
export type FetchProgress = Record<FetchStep, StepStatus>;

// Discriminated union — each variant shares a `screen` literal field.
// TypeScript narrows the full type when you check `state.screen`,
// so you only get access to variant-specific fields (like `answers`)
// inside the corresponding branch.
export type AppState =
	| {screen: 'loading'}
	| {screen: 'tokenEntry'}
	| {screen: 'profileSourceSelection'}
	| {screen: 'questionnaire'}
	| {screen: 'main'; error?: string}
	| {screen: 'fetching'; query: RepoQuery; steps: FetchProgress}
	| {screen: 'largeRepoWarning'; query: RepoQuery; formattedData: string; estimatedTokens: number; contextWindow: number; modelName: string}
	| {screen: 'analysis'; query: RepoQuery; analysis: RepoAnalysis; metrics: ContributorMetrics | null; platformSignals: PlatformSignals}
	| {screen: 'settings'};
