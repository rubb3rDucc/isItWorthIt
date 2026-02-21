import type {Config, UserPlatform, PlatformSignals} from '../types.js';

const OS_LABELS: Record<string, string> = {
	darwin: 'macOS',
	win32: 'Windows',
	linux: 'Linux',
	freebsd: 'FreeBSD',
	openbsd: 'OpenBSD',
};

export function getUserPlatform(config: Config): UserPlatform {
	const os = config.platform ?? process.platform;
	const arch = config.arch ?? process.arch;
	const osLabel = OS_LABELS[os] ?? os;
	const archLabel = arch.toUpperCase();
	return {os, arch, label: `${osLabel} ${archLabel}`};
}

export function detectPlatformSignals(tree: string[]): PlatformSignals {
	const signals: PlatformSignals = {
		windows: [],
		macos: [],
		linux: [],
		unix: [],
		crossPlatform: [],
	};

	for (const path of tree) {
		const name = path.split('/').pop() ?? path;
		const lower = name.toLowerCase();

		// Windows
		if (
			lower.endsWith('.sln') ||
			lower.endsWith('.vcxproj') ||
			lower.endsWith('.bat') ||
			lower.endsWith('.ps1') ||
			lower === 'vcpkg.json' ||
			lower.endsWith('.vsix')
		) {
			signals.windows.push(path);
		}

		// macOS/iOS
		if (
			lower === 'podfile' ||
			lower.endsWith('.xcodeproj') ||
			lower.endsWith('.xcworkspace') ||
			lower === 'package.swift' ||
			lower === 'cartfile'
		) {
			signals.macos.push(path);
		}

		// Linux
		if (
			lower === 'snap' ||
			lower.endsWith('.deb') ||
			lower.endsWith('.rpm') ||
			lower.endsWith('.spec') ||
			lower === 'appimage'
		) {
			signals.linux.push(path);
		}

		// Unix general
		if (
			lower === 'makefile' ||
			lower === 'cmakelists.txt' ||
			lower === 'configure' ||
			lower === 'configure.ac' ||
			(lower.endsWith('.sh') && !path.includes('/'))
		) {
			signals.unix.push(path);
		}

		// Cross-platform
		if (
			lower === 'dockerfile' ||
			lower === 'docker-compose.yml' ||
			lower === 'docker-compose.yaml' ||
			path === '.github/workflows'
		) {
			signals.crossPlatform.push(path);
		}
	}

	return signals;
}

export function formatPlatformContext(signals: PlatformSignals, user: UserPlatform): string {
	const lines: string[] = [];

	lines.push('## Developer Platform');
	lines.push(user.label);
	lines.push('');

	const categories: Array<{label: string; items: string[]}> = [
		{label: 'Windows', items: signals.windows},
		{label: 'macOS/iOS', items: signals.macos},
		{label: 'Linux', items: signals.linux},
		{label: 'Unix general', items: signals.unix},
		{label: 'Cross-platform', items: signals.crossPlatform},
	];

	const hasAny = categories.some(c => c.items.length > 0);
	if (hasAny) {
		lines.push('## Platform Signals Detected');
		for (const cat of categories) {
			if (cat.items.length > 0) {
				lines.push(`- ${cat.label}: ${cat.items.join(', ')}`);
			}
		}
	}

	return lines.join('\n');
}
