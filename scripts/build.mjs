import {rm} from 'node:fs/promises';
import {build} from 'esbuild';

await rm('build', {recursive: true, force: true});

// @inkjs/ui imports `react` without declaring it, so it crashes under strict
// installs such as pnpm's global virtual store. Inline it, along with pastel,
// which also depends on it, so `react` resolves from our own dependencies.
// Everything listed in package.json "dependencies" must stay external.
await build({
	// pastel discovers commands from the file tree, so each stays its own entry.
	entryPoints: ['src/cli.tsx', 'src/commands/**/*.tsx'],
	outbase: 'src',
	outdir: 'build',
	bundle: true,
	splitting: true,
	chunkNames: 'chunks/[name]-[hash]',
	platform: 'node',
	format: 'esm',
	target: 'node20',
	jsx: 'automatic',
	external: ['execa', 'ink', 'react', 'semver', 'zod'],
	// Bundled CommonJS dependencies (commander) still require() node builtins.
	banner: {
		js: "import {createRequire as __createRequire} from 'node:module';\nconst require = __createRequire(import.meta.url);",
	},
	logLevel: 'info',
});
