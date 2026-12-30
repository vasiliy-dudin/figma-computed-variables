import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TokenJSON } from '@core/types';
import { applyToVariables } from '../variableWriter';
import { activateEmptyFileMock, snapshot } from './writerTestKit';

const num = (value: number | string | Record<string, number>) => ({ $type: 'number', $value: value }) as const;

describe('applyToVariables — modes', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const THEME: TokenJSON = { theme: { gap: num({ Light: 1, Dark: 2 }), size: num(8) } };

	it('leaves no unnamed default mode in a new collection', async () => {
		const file = activateEmptyFileMock();
		expect((await applyToVariables(THEME)).errors).toEqual([]);
		expect(snapshot(file)).toEqual({ 'theme/gap': { Light: 1, Dark: 2 }, 'theme/size': { Light: 8, Dark: 8 } });
	});

	it('does not add or rename modes on a second Apply', async () => {
		const file = activateEmptyFileMock();
		await applyToVariables(THEME);
		const before = file.collections[0].modes.map(m => ({ ...m }));
		await applyToVariables(THEME);
		expect(file.collections[0].modes).toEqual(before);
	});

	it('keeps the modes of an existing collection and adds the new one', async () => {
		const file = activateEmptyFileMock();
		await applyToVariables({ theme: { size: num(8) } });
		await applyToVariables(THEME);
		expect(file.collections[0].modes.map(m => m.name)).toEqual(['Mode 1', 'Light', 'Dark']);
	});

	it('keeps "Mode 1" when the JSON names no modes or names it', async () => {
		const file = activateEmptyFileMock();
		await applyToVariables({ a: { size: num(8) }, b: { size: num({ 'Mode 1': 1, 'Mode 2': 2 }) } });
		expect(file.collections.map(c => c.modes.map(m => m.name))).toEqual([['Mode 1'], ['Mode 1', 'Mode 2']]);
	});

	it('applies one named mode on a plan that allows a single mode', async () => {
		const file = activateEmptyFileMock(1);
		expect((await applyToVariables({ theme: { gap: num({ Light: 1 }) } })).errors).toEqual([]);
		expect(snapshot(file)).toEqual({ 'theme/gap': { Light: 1 } });
	});

	// A refused mode used to abort Apply and leave variables without values.
	it('reports a refused mode and still writes everything else', async () => {
		const file = activateEmptyFileMock(1);
		const { errors } = await applyToVariables({ base: { x: num(1) }, ...THEME });

		expect(errors.map(e => [e.collection, e.mode])).toEqual([['theme', 'Dark']]);
		expect(errors[0].message).toContain('Limited to 1 modes only');
		expect(snapshot(file)).toEqual({ 'base/x': { 'Mode 1': 1 }, 'theme/gap': { Light: 1 }, 'theme/size': { Light: 8 } });
	});
});

describe('applyToVariables — type mismatch', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('reports a token whose variable has another type, without touching the variable', async () => {
		const file = activateEmptyFileMock();
		await applyToVariables({ flags: { size: num(8), other: num(1) } });
		const { errors } = await applyToVariables({
			flags: { size: { $type: 'string', $value: 'large', $description: 'changed' }, other: num(2) },
		});

		expect(errors.map(e => e.token)).toEqual(['size']);
		expect(errors[0].message).toContain('type FLOAT');
		expect(snapshot(file)).toEqual({ 'flags/size': { 'Mode 1': 8 }, 'flags/other': { 'Mode 1': 2 } });
		expect([...file.variables.values()][0].description).toBe('');
	});
});
