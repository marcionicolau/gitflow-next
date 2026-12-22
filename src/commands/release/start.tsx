import React from 'react';
import zod from 'zod';
import {StartFlow} from '../../lib/startFlow.js';

export const options = zod.object({
	bump: zod.enum(['major', 'minor', 'patch']).optional().describe('Semver bump (skip interactive picker)'),
	changelog: zod.boolean().default(true).describe('Update CHANGELOG.md from conventional commits'),
});

type Props = {
	options: zod.infer<typeof options>;
};

export default function ReleaseStart({options: opts}: Props) {
	return <StartFlow kind="release" bump={opts.bump} changelog={opts.changelog} />;
}
