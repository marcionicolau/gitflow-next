import React from 'react';
import zod from 'zod';
import {StartFlow} from '../../lib/startFlow.js';

export const options = zod.object({
	changelog: zod.boolean().default(true).describe('Update CHANGELOG.md from conventional commits'),
});

type Props = {
	options: zod.infer<typeof options>;
};

export default function HotfixStart({options: opts}: Props) {
	return <StartFlow kind="hotfix" changelog={opts.changelog} />;
}
