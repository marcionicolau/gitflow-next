import fs from 'node:fs';
import path from 'node:path';

// Minimal git extension config written when none exists yet.
export const freshSpeckitConfig = `# Git Branching Workflow Extension Configuration
# Interop settings managed by gfn — spec-kit branches land in gfn's feature/*
# namespace and auto-commits use conventional commit messages.

branch_numbering: sequential
branch_template: ""
branch_prefix: "feature"
init_commit_message: "chore: initial commit"
commit_style: conventional

auto_commit:
  default: true
`;

// Keys gfn manages in an existing git-config.yml.
const managedKeys: Array<{key: string; value: string}> = [
	{key: 'branch_prefix', value: '"feature"'},
	{key: 'commit_style', value: 'conventional'},
];

export const speckitConfigRelPath = path.join('.specify', 'extensions', 'git', 'git-config.yml');

export function patchSpeckitConfig(existing: string): {content: string; patched: string[]} {
	let content = existing;
	const patched: string[] = [];

	for (const {key, value} of managedKeys) {
		const pattern = new RegExp(`^${key}:.*$`, 'm');
		if (pattern.test(content)) {
			const current = content.match(pattern)![0];
			const desired = `${key}: ${value}`;
			if (current.trim() !== desired) {
				content = content.replace(pattern, desired);
				patched.push(`${key} → ${value}`);
			}
		} else {
			content = `${content.trimEnd()}\n${key}: ${value}\n`;
			patched.push(`${key} → ${value} (added)`);
		}
	}

	return {content, patched};
}

export function writeSpeckitConfig(root: string): string {
	const fullPath = path.join(root, speckitConfigRelPath);
	if (fs.existsSync(fullPath)) {
		const existing = fs.readFileSync(fullPath, 'utf8');
		const {content, patched} = patchSpeckitConfig(existing);
		if (patched.length === 0) {
			return 'already aligned';
		}

		fs.writeFileSync(fullPath, content);
		return patched.join(', ');
	}

	fs.mkdirSync(path.dirname(fullPath), {recursive: true});
	fs.writeFileSync(fullPath, freshSpeckitConfig);
	return 'created';
}
