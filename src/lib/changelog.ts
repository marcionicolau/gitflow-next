import fs from 'node:fs';
import path from 'node:path';
import {git, listTags, repoRoot} from './git.js';
import {parseCommitHeader} from './conventional.js';

export type ChangelogCommit = {
	hash: string;
	type: string;
	scope?: string;
	breaking: boolean;
	message: string;
};

// Commits (hash + parsed header) since the latest v* tag, or all commits when untagged.
export async function commitsSinceLastTagDetailed(ref?: string): Promise<ChangelogCommit[]> {
	let range: string | undefined;
	if (ref) {
		range = `${ref}..HEAD`;
	} else {
		const tags = await listTags();
		if (tags.length > 0) {
			range = `${tags[0]}..HEAD`;
		}
	}

	let out: string;
	try {
		out = await git(['log', '--format=%h%x1f%s', ...(range ? [range] : [])]);
	} catch {
		return [];
	}

	const commits: ChangelogCommit[] = [];
	for (const line of out.split('\n').filter(Boolean)) {
		const [hash, ...rest] = line.split('\x1f');
		const subject = rest.join('\x1f');
		if (subject.startsWith("Merge branch '")) {
			continue;
		}

		const parsed = parseCommitHeader(subject);
		if (!parsed) {
			continue;
		}

		commits.push({hash: hash!, ...parsed});
	}

	return commits;
}

const sectionByType: Record<string, string> = {
	feat: 'Features',
	fix: 'Bug Fixes',
	perf: 'Performance Improvements',
};

function renderEntry(commit: ChangelogCommit): string {
	const scope = commit.scope ? `**${commit.scope}:** ` : '';
	return `* ${scope}${commit.message} (${commit.hash})`;
}

// conventional-changelog style: feat/fix/perf sections, breaking commits pulled out.
export function renderChangelogSection(version: string, date: string, commits: ChangelogCommit[]): string | undefined {
	const breaking = commits.filter(c => c.breaking);
	const grouped = new Map<string, ChangelogCommit[]>();

	for (const commit of commits) {
		if (commit.breaking) {
			continue;
		}

		const section = sectionByType[commit.type];
		if (!section) {
			continue;
		}

		const list = grouped.get(section) ?? [];
		list.push(commit);
		grouped.set(section, list);
	}

	if (breaking.length === 0 && grouped.size === 0) {
		return undefined;
	}

	const parts = [`## ${version} (${date})`];
	if (breaking.length > 0) {
		parts.push(`### BREAKING CHANGES\n\n${breaking.map(renderEntry).join('\n')}`);
	}

	for (const section of ['Features', 'Bug Fixes', 'Performance Improvements']) {
		const list = grouped.get(section);
		if (list && list.length > 0) {
			parts.push(`### ${section}\n\n${list.map(renderEntry).join('\n')}`);
		}
	}

	return parts.join('\n\n');
}

const preamble = `# Changelog\n\nAll notable changes to this project are documented in this file.\n`;

// Insert the new section after the preamble, newest first. Returns the status.
export async function updateChangelog(version: string): Promise<string> {
	const root = await repoRoot();
	const fullPath = path.join(root, 'CHANGELOG.md');
	const commits = await commitsSinceLastTagDetailed();
	const date = new Date().toISOString().slice(0, 10);
	const section = renderChangelogSection(version, date, commits);

	if (!section) {
		return 'no qualifying commits — skipped';
	}

	if (!fs.existsSync(fullPath)) {
		fs.writeFileSync(fullPath, `${preamble}\n${section}\n`);
		return 'created';
	}

	const existing = fs.readFileSync(fullPath, 'utf8');
	const firstSection = existing.search(/^## /m);
	if (firstSection === -1) {
		const base = existing.trimEnd();
		fs.writeFileSync(fullPath, `${base}\n\n${section}\n`);
	} else {
		const head = existing.slice(0, firstSection).trimEnd();
		const tail = existing.slice(firstSection);
		fs.writeFileSync(fullPath, `${head}\n\n${section}\n\n${tail}`);
	}

	return 'updated';
}
