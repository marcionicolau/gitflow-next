import {git, listTags} from './git.js';
import type {BumpType} from './version.js';

// Commit types per @commitlint/config-conventional (Angular convention).
export const commitTypes = [
	{type: 'feat', description: 'A new feature', bump: 'minor'},
	{type: 'fix', description: 'A bug fix', bump: 'patch'},
	{type: 'perf', description: 'A performance improvement', bump: 'patch'},
	{type: 'refactor', description: 'Code change that neither fixes a bug nor adds a feature', bump: 'none'},
	{type: 'docs', description: 'Documentation only changes', bump: 'none'},
	{type: 'style', description: 'Formatting, whitespace — no code meaning change', bump: 'none'},
	{type: 'test', description: 'Adding or correcting tests', bump: 'none'},
	{type: 'build', description: 'Build system or dependency changes', bump: 'none'},
	{type: 'ci', description: 'CI configuration and scripts', bump: 'none'},
	{type: 'chore', description: 'Maintenance — no production code change', bump: 'none'},
	{type: 'revert', description: 'Reverts a previous commit', bump: 'none'},
] as const;

export type CommitType = (typeof commitTypes)[number]['type'];

export const commitTypeNames: string[] = commitTypes.map(t => t.type);

export type ParsedCommit = {
	type: string;
	scope?: string;
	breaking: boolean;
	message: string;
};

const headerPattern = /^([a-z]+)(?:\(([^()]*)\))?(!)?:\s+(.+)$/;

export function parseCommitHeader(header: string): ParsedCommit | undefined {
	const match = headerPattern.exec(header.trim());
	if (!match) {
		return undefined;
	}

	return {
		type: match[1]!,
		scope: match[2] ?? undefined,
		breaking: match[3] === '!',
		message: match[4]!,
	};
}

export function isConventionalCommit(header: string): boolean {
	const parsed = parseCommitHeader(header);
	return parsed !== undefined && commitTypeNames.includes(parsed.type);
}

export function formatCommitHeader(type: string, message: string, scope?: string, breaking = false): string {
	const scopePart = scope ? `(${scope})` : '';
	const breakingPart = breaking ? '!' : '';
	return `${type}${scopePart}${breakingPart}: ${message}`;
}

export type CommitAnalysis = {
	suggested: BumpType;
	counts: {feat: number; fix: number; breaking: number; other: number};
	total: number;
	convTotal: number;
};

// Infer the semver bump from conventional commit subjects.
// breaking > feat (minor) > fix/perf (patch) > everything else (patch floor
// when there are commits at all — a release with only chores still ships as patch).
export function analyzeCommits(subjects: string[]): CommitAnalysis {
	const counts = {feat: 0, fix: 0, breaking: 0, other: 0};
	let conventional = 0;

	for (const subject of subjects) {
		// Merge commits created by gfn itself are workflow noise.
		if (subject.startsWith("Merge branch '")) {
			continue;
		}

		const parsed = parseCommitHeader(subject);
		if (!parsed) {
			counts.other += 1;
			continue;
		}

		conventional += 1;
		if (parsed.breaking) {
			counts.breaking += 1;
		} else if (parsed.type === 'feat') {
			counts.feat += 1;
		} else if (parsed.type === 'fix' || parsed.type === 'perf') {
			counts.fix += 1;
		} else {
			counts.other += 1;
		}
	}

	let suggested: BumpType = 'patch';
	if (counts.breaking > 0) {
		suggested = 'major';
	} else if (counts.feat > 0) {
		suggested = 'minor';
	}

	return {suggested, counts, total: subjects.length, convTotal: conventional};
}

// Subjects of commits since the latest v* tag (or all commits when untagged).
export async function commitsSinceLastTag(ref?: string): Promise<string[]> {
	let range: string | undefined;
	if (ref) {
		range = `${ref}..HEAD`;
	} else {
		const tags = await listTags();
		if (tags.length > 0) {
			range = `${tags[0]}..HEAD`;
		}
	}

	try {
		const out = await git(['log', '--format=%s', ...(range ? [range] : [])]);
		return out ? out.split('\n').filter(Boolean) : [];
	} catch {
		return [];
	}
}

// Scopes mined from the repo's own commit history, deduped and frequency-ordered —
// feeds autocomplete in interactive prompts.
export async function mineScopes(limit = 200): Promise<string[]> {
	let out: string;
	try {
		out = await git(['log', `--format=%s`, `-${limit}`]);
	} catch {
		return [];
	}

	const counts = new Map<string, number>();
	for (const line of out.split('\n').filter(Boolean)) {
		const parsed = parseCommitHeader(line);
		if (parsed?.scope) {
			counts.set(parsed.scope, (counts.get(parsed.scope) ?? 0) + 1);
		}
	}

	return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([scope]) => scope);
}
