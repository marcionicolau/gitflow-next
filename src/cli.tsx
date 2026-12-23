#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import Pastel from 'pastel';

// Without an explicit version, pastel reads the package.json of the user's current directory.
const {version} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {version: string};

const app = new Pastel({
	importMeta: import.meta,
	name: 'gfn',
	version,
	description: 'gitflow-next — branching workflow for AI-agentic, spec-driven development',
});

await app.run();
