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
					gflow is not initialized in this repository (on <Text color="cyan">{state.current}</Text>).
				</Text>
				<Text>
					Run <Text color="green" bold>gflow init</Text> to set up the workflow.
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
				<Text bold>gflow</Text>
				<Badge color="blue">{config.mode}</Badge>
				<Badge color="magenta">v{config.version}</Badge>
				{latestTag ? <Badge color="green">latest tag {latestTag}</Badge> : <Badge color="gray">no tags yet</Badge>}
			</Box>
			<Newline />
			<Box gap={1}>
				<Text dimColor>on branch</Text>
				<Text color="cyan" bold>{state.current}</Text>
			</Box>
			<BranchGroup title="trunk" color="green" branches={state.branches.filter(b => b === config.branches.trunk)} />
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
					<Text dimColor>none — run gflow install agent</Text>
				)}
			</Box>
		</Box>
	);
}
