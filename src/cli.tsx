#!/usr/bin/env node
import Pastel from 'pastel';

const app = new Pastel({
	importMeta: import.meta,
	name: 'gflow',
	description: 'git-flow-v2 — branch/trunk workflow for AI-agentic, spec-driven development',
});

await app.run();
