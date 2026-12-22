import {execa, ExecaError} from 'execa';

export type GitResult = {
	stdout: string;
};

export async function git(args: string[], cwd?: string): Promise<string> {
	// cleanup: false — execa's exit hook, on removal, also strips ink's, and ink
	// then never writes its final frame when output is not a terminal.
	const result = await execa('git', args, {cwd, cleanup: false});
	return String(result.stdout as string).trim();
}

export function gitErrorMessage(error: unknown): string {
	if (error instanceof ExecaError) {
		const stderr = typeof error.stderr === 'string' ? String(error.stderr as string).trim() : '';
		return stderr || error.shortMessage || error.message;
	}

	return error instanceof Error ? error.message : String(error);
}

export async function isInsideRepo(): Promise<boolean> {
	try {
		const out = await git(['rev-parse', '--is-inside-work-tree']);
		return out === 'true';
	} catch {
		return false;
	}
}

export async function repoRoot(): Promise<string> {
	return git(['rev-parse', '--show-toplevel']);
}

export async function currentBranch(): Promise<string> {
	return git(['branch', '--show-current']);
}

export async function listBranches(): Promise<string[]> {
	const out = await git(['branch', '--format=%(refname:short)']);
	return out ? out.split('\n').map(line => line.trim()).filter(Boolean) : [];
}

export async function branchExists(name: string): Promise<boolean> {
	try {
		await git(['rev-parse', '--verify', `refs/heads/${name}`]);
		return true;
	} catch {
		return false;
	}
}

export async function hasCommits(): Promise<boolean> {
	try {
		await git(['rev-parse', '--verify', 'HEAD']);
		return true;
	} catch {
		return false;
	}
}

export async function isWorkingTreeClean(): Promise<boolean> {
	const out = await git(['status', '--porcelain']);
	return out === '';
}

export async function defaultBranch(): Promise<string | undefined> {
	try {
		const out = await git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']);
		return out.replace(/^origin\//, '');
	} catch {
		return undefined;
	}
}

export async function listTags(): Promise<string[]> {
	const out = await git(['tag', '--list', '--sort=-v:refname']);
	return out ? out.split('\n').filter(Boolean) : [];
}
