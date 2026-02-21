const GITHUB_URL_RE =
	/^(?:https?:\/\/)?(?:github\.com\/)?(?<owner>[a-zA-Z0-9_.-]+)\/(?<repo>[a-zA-Z0-9_.-]+)\/?$/;

export function parseGitHubUrl(
	input: string,
): {owner: string; repo: string} | null {
	const match = GITHUB_URL_RE.exec(input.trim());
	if (!match?.groups) {
		return null;
	}

	return {
		owner: match.groups['owner']!,
		repo: match.groups['repo']!,
	};
}
