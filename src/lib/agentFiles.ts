import fs from 'node:fs';
import path from 'node:path';
import {
	type AgentFile,
	claudeFiles,
	devinFiles,
	gfnSectionEnd,
	gfnSectionStart,
} from './templates/agents.js';
import type {Gf2Config} from './config.js';

export type AgentName = 'claude' | 'devin';

export function agentFiles(config: Gf2Config, agent: AgentName, opts: {speckit?: boolean} = {}): AgentFile[] {
	return agent === 'claude' ? claudeFiles(config, opts) : devinFiles(config, opts);
}

function escapeRegex(input: string): string {
	return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function managedPattern(): RegExp {
	return new RegExp(`${escapeRegex(gfnSectionStart)}[\\s\\S]*?${escapeRegex(gfnSectionEnd)}`);
}

export function mergeManagedFile(existing: string | undefined, section: string, header: string): string {
	const managed = `${gfnSectionStart}\n${section.trim()}\n${gfnSectionEnd}`;
	if (!existing) {
		return `${header}\n\n${managed}\n`;
	}

	if (managedPattern().test(existing)) {
		return existing.replace(managedPattern(), managed);
	}

	return `${existing.trimEnd()}\n\n${managed}\n`;
}

export function stripManagedSection(existing: string): string {
	return existing.replace(managedPattern(), '').replace(/^# (CLAUDE|AGENTS)\.md\s*\n/, '').trim();
}

export async function writeAgentFiles(root: string, files: AgentFile[]): Promise<string[]> {
	const written: string[] = [];

	for (const file of files) {
		const fullPath = path.join(root, file.path);
		const isManagedDoc = file.path === 'CLAUDE.md' || file.path === 'AGENTS.md';
		const exists = fs.existsSync(fullPath);
		let content: string;

		if (isManagedDoc) {
			const existing = exists ? fs.readFileSync(fullPath, 'utf8') : undefined;
			content = mergeManagedFile(existing, file.content, `# ${file.path === 'CLAUDE.md' ? 'CLAUDE.md' : 'AGENTS.md'}`);
		} else {
			content = file.content;
		}

		fs.mkdirSync(path.dirname(fullPath), {recursive: true});
		fs.writeFileSync(fullPath, content);
		written.push(file.path);
	}

	return written;
}

function removeEmptyParents(root: string, filePath: string): void {
	let dir = path.dirname(filePath);
	while (dir !== root && dir.startsWith(root + path.sep)) {
		if (!fs.existsSync(dir) || fs.readdirSync(dir).length > 0) {
			break;
		}

		fs.rmdirSync(dir);
		dir = path.dirname(dir);
	}
}

export async function removeAgentFiles(root: string, config: Gf2Config, agent: AgentName): Promise<string[]> {
	const removed: string[] = [];

	for (const file of agentFiles(config, agent)) {
		const fullPath = path.join(root, file.path);
		if (!fs.existsSync(fullPath)) {
			continue;
		}

		const isManagedDoc = file.path === 'CLAUDE.md' || file.path === 'AGENTS.md';
		if (isManagedDoc) {
			const stripped = stripManagedSection(fs.readFileSync(fullPath, 'utf8'));
			if (stripped) {
				fs.writeFileSync(fullPath, stripped + '\n');
			} else {
				fs.unlinkSync(fullPath);
			}
		} else {
			fs.unlinkSync(fullPath);
		}

		removeEmptyParents(root, fullPath);
		removed.push(file.path);
	}

	return removed;
}
