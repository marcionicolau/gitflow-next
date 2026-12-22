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

export async function scaffoldSpec(name: string): Promise<string> {
	const slug = kebabCase(name);
	if (!slug) {
		throw new Error('Spec name must contain at least one letter or digit.');
	}

	const number = await nextSpecNumber();
	const id = `${String(number).padStart(3, '0')}-${slug}`;
	const dir = path.join(await specsDir(), id);
	fs.mkdirSync(dir, {recursive: true});
	fs.writeFileSync(path.join(dir, 'spec.md'), specTemplate(slug));
	fs.writeFileSync(path.join(dir, 'plan.md'), planTemplate(slug));
	fs.writeFileSync(path.join(dir, 'tasks.md'), tasksTemplate(slug));
	return path.join('specs', id);
}
