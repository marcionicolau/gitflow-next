import React, {useEffect, useState} from 'react';
import {Box, Text, Newline} from 'ink';
import {Badge, Spinner} from '@inkjs/ui';
import {type Gf2Config, loadConfig} from './config.js';
import {currentBranch, isInsideRepo, listBranches, listTags} from './git.js';

type State = {
	loading: boolean;
	config?: Gf2Config;
	current?: string;
	branches: string[];
	tags: string[];
	notRepo?: boolean;
};

// Next commands that make sense from where the user is standing.
function nextSteps(config: Gf2Config, current: string, releases: string[], hotfixes: string[]): Array<[string, string]> {
	if (current.startsWith(config.prefixes.feature)) {
		return [['gfn commit', 'commit staged changes'], ['gfn feature finish', 'merge this feature']];
	}

	if (current.startsWith(config.prefixes.release)) {
		return [['gfn commit', 'polish the release'], ['gfn release finish', 'merge and tag']];
	}

	if (current.startsWith(config.prefixes.hotfix)) {
		return [['gfn commit', 'commit the fix'], ['gfn hotfix finish', 'merge and tag']];
	}

	if (releases.length > 0) {
		return [['gfn release finish', `ship ${releases[0]}`]];
	}

	if (hotfixes.length > 0) {
		return [['gfn hotfix finish', `ship ${hotfixes[0]}`]];
	}

	return [['gfn feature start', 'begin new work'], ['gfn release start', 'cut a release'], ['gfn hotfix start', 'patch production']];
}

function BranchGroup({title, color, branches}: {title: string; color: string; branches: string[]}) {
	return (
		<Box gap={1}>
			<Badge color={color}>{title}</Badge>
			<Text>{branches.length > 0 ? branches.join(', ') : '—'}</Text>
		</Box>
	);
}

export default function Dashboard() {
	const [state, setState] = useState<State>({loading: true, branches: [], tags: []});

	useEffect(() => {
		(async () => {
			if (!(await isInsideRepo())) {
				setState({loading: false, notRepo: true, branches: [], tags: []});
				return;
			}

			const [config, current, branches, tags] = await Promise.all([
				loadConfig(),
				currentBranch(),
				listBranches(),
				listTags(),
			]);
			setState({loading: false, config, current, branches, tags});
		})();
	}, []);

	if (state.loading) {
		return <Spinner label="Loading repository state…" />;
	}

	if (state.notRepo) {
		return <Text color="red">Not inside a git repository.</Text>;
	}

	const {config} = state;
	if (!config) {
		return (
			<Box flexDirection="column">
				<Text>
					gfn is not initialized in this repository (on <Text color="cyan">{state.current}</Text>).
				</Text>
				<Text>
					Run <Text color="green" bold>gfn init</Text> to set up the workflow.
				</Text>
			</Box>
		);
	}

	const features = state.branches.filter(b => b.startsWith(config.prefixes.feature));
	const releases = state.branches.filter(b => b.startsWith(config.prefixes.release));
	const hotfixes = state.branches.filter(b => b.startsWith(config.prefixes.hotfix));
	const latestTag = state.tags[0];

	return (
		<Box flexDirection="column" paddingX={1}>
			<Box gap={1}>
				<Text bold>gfn</Text>
				<Badge color="blue">{config.mode}</Badge>
				<Badge color="magenta">v{config.version}</Badge>
				{latestTag ? <Badge color="green">latest tag {latestTag}</Badge> : <Badge color="gray">no tags yet</Badge>}
			</Box>
			<Newline />
			<Box gap={1}>
				<Text dimColor>on branch</Text>
				<Text color="cyan" bold>{state.current}</Text>
			</Box>
			<BranchGroup title="main" color="green" branches={state.branches.filter(b => b === config.branches.main)} />
			{config.mode === 'git-flow' ? (
				<BranchGroup title="dev" color="green" branches={state.branches.filter(b => b === config.branches.dev)} />
			) : undefined}
			<BranchGroup title="features" color="yellow" branches={features} />
			<BranchGroup title="releases" color="red" branches={releases} />
			<BranchGroup title="hotfixes" color="red" branches={hotfixes} />
			<Newline />
			<Box gap={1}>
				<Text dimColor>agents:</Text>
				{config.agents.length > 0 ? (
					config.agents.map(agent => <Badge key={agent} color="cyan">{agent}</Badge>)
				) : (
					<Text dimColor>none — run gfn install agent</Text>
				)}
			</Box>
			<Box flexDirection="column" marginTop={1}>
				<Text dimColor>next:</Text>
				{nextSteps(config, state.current ?? '', releases, hotfixes).map(([command, why]) => (
					<Text key={command}>
						{'  '}
						<Text color="cyan">{command.padEnd(20)}</Text>
						<Text dimColor>{why}</Text>
					</Text>
				))}
			</Box>
		</Box>
	);
}
