import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Input history lives inside the git directory: gfn commands are one-shot, so it
// has to outlive the process, and it must never dirty the working tree.
type Store = Record<string, string[]>;

const maxEntries = 50;
let cached: {file?: string; store: Store} | undefined;

function load(): {file?: string; store: Store} {
	if (cached) {
		return cached;
	}

	cached = {store: {}};
	try {
		const gitDir = execFileSync('git', ['rev-parse', '--git-common-dir'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim();
		cached.file = path.resolve(gitDir, 'gfn', 'history.json');
		const raw = JSON.parse(fs.readFileSync(cached.file, 'utf8')) as Record<string, unknown>;
		for (const [kind, list] of Object.entries(raw)) {
			if (Array.isArray(list)) {
				cached.store[kind] = list.filter((v): v is string => typeof v === 'string');
			}
		}
	} catch {
		// Missing or corrupt history is not an error — start empty.
	}

	return cached;
}

// Newest first.
export function historyFor(kind?: string): string[] {
	return kind ? (load().store[kind] ?? []) : [];
}

export function pushHistory(kind: string | undefined, value: string): void {
	if (!kind || !value.trim()) {
		return;
	}

	const {file, store} = load();
	store[kind] = [value, ...(store[kind] ?? []).filter(v => v !== value)].slice(0, maxEntries);

	if (file) {
		try {
			fs.mkdirSync(path.dirname(file), {recursive: true});
			fs.writeFileSync(file, JSON.stringify(store));
		} catch {
			// History is a convenience; never fail the command over it.
		}
	}
}
