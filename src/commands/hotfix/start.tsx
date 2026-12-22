import React from 'react';
import zod from 'zod';
import {StartFlow} from '../../lib/startFlow.js';

export const options = zod.object({
	bump: zod.enum(['patch']).optional().describe('Skip the picker (hotfixes are always patch)'),
	changelog: zod.boolean().default(true).describe('Update CHANGELOG.md from conventional commits'),
});

type Props = {
	options: zod.infer<typeof options>;
};

export default function HotfixStart({options: opts}: Props) {
	return <StartFlow kind="hotfix" bump={opts.bump} changelog={opts.changelog} />;
}
