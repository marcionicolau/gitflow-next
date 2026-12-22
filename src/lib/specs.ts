import fs from 'node:fs';
import path from 'node:path';
import {repoRoot} from './git.js';
import {planTemplate, specTemplate, tasksTemplate} from './templates/spec.js';

export function kebabCase(input: string): string {
	return input
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export async function specsDir(): Promise<string> {
	const root = await repoRoot();
	return path.join(root, 'specs');
}

export async function nextSpecNumber(): Promise<number> {
	const dir = await specsDir();
	if (!fs.existsSync(dir)) {
		return 1;
	}

	let max = 0;
	for (const entry of fs.readdirSync(dir)) {
		const match = /^(\d+)-/.exec(entry);
		if (match) {
			max = Math.max(max, Number.parseInt(match[1]!, 10));
		}
	}

	return max + 1;
}

// Allocate the spec-kit-style id (NNN-slug) for a feature without writing anything.
// The same id is used for the spec directory AND the feature branch, so branches
// match the spec-kit git extension convention ({number}-{slug}).
export async function allocSpecId(name: string): Promise<{id: string; slug: string}> {
	const slug = kebabCase(name);
	if (!slug) {
		throw new Error('Spec name must contain at least one letter or digit.');
	}

	const number = await nextSpecNumber();
	return {id: `${String(number).padStart(3, '0')}-${slug}`, slug};
}

export async function scaffoldSpec(name: string, existingId?: string): Promise<string> {
	const {id, slug} = existingId ? {id: existingId, slug: kebabCase(name)} : await allocSpecId(name);
	const dir = path.join(await specsDir(), id);
	fs.mkdirSync(dir, {recursive: true});
	const writeIfMissing = (file: string, content: string) => {
		const fullPath = path.join(dir, file);
		if (!fs.existsSync(fullPath)) {
			fs.writeFileSync(fullPath, content);
		}
	};

	writeIfMissing('spec.md', specTemplate(slug));
	writeIfMissing('plan.md', planTemplate(slug));
	writeIfMissing('tasks.md', tasksTemplate(slug));
	return path.join('specs', id);
}

// True when the repository has spec-kit (github/spec-kit) initialized.
export async function hasSpeckit(): Promise<boolean> {
	try {
		const root = await repoRoot();
		return fs.existsSync(path.join(root, '.specify'));
	} catch {
		return false;
	}
}
