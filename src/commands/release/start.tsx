import React from 'react';
import zod from 'zod';
import {StartFlow} from '../../lib/startFlow.js';

export const options = zod.object({
	bump: zod.enum(['major', 'minor', 'patch']).optional().describe('Semver bump (skip interactive picker)'),
});

type Props = {
	options: zod.infer<typeof options>;
};

export default function ReleaseStart({options: opts}: Props) {
	return <StartFlow kind="release" bump={opts.bump} />;
}
