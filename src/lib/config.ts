import fs from 'node:fs';
import path from 'node:path';
import {z} from 'zod';
import {repoRoot} from './git.js';

export const workflowModes = ['git-flow', 'trunk'] as const;

export const configSchema = z.object({
	version: z.string(),
	mode: z.enum(workflowModes),
	branches: z.object({
		trunk: z.string(),
		dev: z.string(),
	}),
	prefixes: z.object({
		feature: z.string(),
		release: z.string(),
		hotfix: z.string(),
	}),
	versionFiles: z.array(z.string()),
	agents: z.array(z.enum(['claude', 'devin'])),
});

export type Gf2Config = z.infer<typeof configSchema>;

export const configFileName = '.gflowrc.json';

export async function configPath(): Promise<string> {
	const root = await repoRoot();
	return path.join(root, configFileName);
}

export async function loadConfig(): Promise<Gf2Config | undefined> {
	let file: string;
	try {
		file = await configPath();
	} catch {
		return undefined;
	}

	if (!fs.existsSync(file)) {
		return undefined;
	}

	const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
	return configSchema.parse(raw);
}

export async function requireConfig(): Promise<Gf2Config> {
	const config = await loadConfig();
	if (!config) {
		throw new Error(`No ${configFileName} found — run \`gflow init\` first.`);
	}

	return config;
}

export async function saveConfig(config: Gf2Config): Promise<void> {
	const file = await configPath();
	fs.writeFileSync(file, JSON.stringify(config, null, '\t') + '\n');
}

export function integrationBranch(config: Gf2Config): string {
	return config.mode === 'git-flow' ? config.branches.dev : config.branches.trunk;
}
