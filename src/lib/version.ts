import fs from 'node:fs';
import path from 'node:path';
import semver from 'semver';
import {repoRoot} from './git.js';
import type {Gf2Config} from './config.js';

export type BumpType = 'major' | 'minor' | 'patch';

export function nextVersion(current: string, bump: BumpType): string {
	const next = semver.inc(current, bump);
	if (!next) {
		throw new Error(`Cannot bump invalid version "${current}".`);
	}

	return next;
}

export async function writeVersion(config: Gf2Config, version: string): Promise<string[]> {
	const root = await repoRoot();
	const updated: string[] = [];

	for (const file of config.versionFiles) {
		const fullPath = path.join(root, file);
		if (!fs.existsSync(fullPath)) {
			continue;
		}

		if (file.endsWith('.json')) {
			const json = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as Record<string, unknown>;
			json['version'] = version;
			fs.writeFileSync(fullPath, JSON.stringify(json, null, 2) + '\n');
			updated.push(file);
			continue;
		}

		const content = fs.readFileSync(fullPath, 'utf8');
		const replaced = content.replace(/\d+\.\d+\.\d+/, version);
		if (replaced !== content) {
			fs.writeFileSync(fullPath, replaced);
			updated.push(file);
		}
	}

	return updated;
}
