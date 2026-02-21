export type ProfileSource =
	| 'github'
	| 'localDirectory'
	| 'questionnaire'
	| 'resume'
	| 'plainText';

export type Config = {
	githubToken?: string;
	ollamaModel?: string;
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
};

// Discriminated union — each variant shares a `screen` literal field.
// TypeScript narrows the full type when you check `state.screen`,
// so you only get access to variant-specific fields (like `answers`)
// inside the corresponding branch.
export type AppState =
	| {screen: 'loading'}
	| {screen: 'tokenEntry'}
	| {screen: 'profileSourceSelection'}
	| {screen: 'questionnaire'}
	| {screen: 'main'};
