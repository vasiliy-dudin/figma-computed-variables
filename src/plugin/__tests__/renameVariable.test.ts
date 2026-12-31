import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyToVariables } from '../variableWriter';
import { renameVariable } from '../renameVariable';
import { activateEmptyFileMock, snapshot } from './writerTestKit';
import type { TokenJSON } from '@core/types';

const BEFORE: TokenJSON = {
	base: { color: { primary: { $type: 'color', $value: '#0000FF' }, accent: { $type: 'color', $value: '#FF0000' } } },
	semantic: { link: { $type: 'color', $value: '{color.primary}' } },
};
const AFTER: TokenJSON = {
	base: { color: { brand: { $type: 'color', $value: '#0000FF' }, accent: { $type: 'color', $value: '#FF0000' } } },
	semantic: { link: { $type: 'color', $value: '{color.brand}' } },
};

describe('renameVariable', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('keeps the variable, so the next Apply creates none', async () => {
		const file = activateEmptyFileMock();
		await applyToVariables(BEFORE);
		const ids = [...file.variables.keys()];

		await renameVariable({ collection: 'base', from: 'color.primary', to: 'color.brand' });
		await applyToVariables(AFTER);

		expect([...file.variables.keys()]).toEqual(ids);
		expect(snapshot(file)['semantic/link']).toEqual({ 'Mode 1': { alias: 'base/color/brand' } });
	});

	it('refuses a name that Figma already has', async () => {
		const file = activateEmptyFileMock();
		await applyToVariables(BEFORE);

		await expect(renameVariable({ collection: 'base', from: 'color.primary', to: 'color.accent' })).rejects.toThrow('color/accent');
		expect(Object.keys(snapshot(file))).toContain('base/color/primary');
	});

	it.each(['base', 'missing'])('does nothing for a token that was never applied, in collection %j', async collection => {
		const file = activateEmptyFileMock();
		await applyToVariables(BEFORE);
		const before = snapshot(file);

		await renameVariable({ collection, from: 'color.new', to: 'color.newer' });
		expect(snapshot(file)).toEqual(before);
	});
});
