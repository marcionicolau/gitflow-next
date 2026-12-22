#!/usr/bin/env node
import Pastel from 'pastel';

const app = new Pastel({
	importMeta: import.meta,
	name: 'gfn',
	description: 'gitflow-next — branch/trunk workflow for AI-agentic, spec-driven development',
});

await app.run();
