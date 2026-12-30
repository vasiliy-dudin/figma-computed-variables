import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TokenJSON } from '@core/types';
import { applyToVariables } from '../variableWriter';
import { activateEmptyFileMock, snapshot } from './writerTestKit';

const color = (value: string) => ({ $type: 'color', $value: value }) as const;
const opacity = (value: number) => ({ $type: 'number', $value: value, $scope: 'COLOR_OPACITY' }) as const;

// The file already has a collection the JSON knows nothing about, with the same token paths.
describe('applyToVariables — references when Figma has collections missing from the JSON', () => {
	let file: ReturnType<typeof activateEmptyFileMock>;

	beforeEach(async () => {
		file = activateEmptyFileMock();
		await applyToVariables({ legacy: { brand: color('#FF0000'), faint: opacity(10), glass: color('#FF000080') } });
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	async function applied(value: string): Promise<unknown> {
		const json: TokenJSON = {
			foundation: { brand: color('#0066FF'), faint: opacity(10), glass: color('#0066FF80') },
			ui: { subject: color(value) },
		};
		expect((await applyToVariables(json)).errors).toEqual([]);
		return snapshot(file)['ui/subject']['Mode 1'];
	}

	it('links an alias to the collection in the JSON', async () => {
		expect(await applied('{brand}')).toEqual({ alias: 'foundation/brand' });
	});

	it('links both sides of a composed colour to the collection in the JSON', async () => {
		expect(await applied('alpha({brand}, {faint})')).toEqual({
			color: { alias: 'foundation/brand' },
			opacity: { alias: 'foundation/faint' },
		});
	});

	it('does not keep a composed colour that is linked to the other collection', async () => {
		await applied('{glass}');
		const variables = [...file.variables.values()];
		const legacyGlass = variables.find(v => v.name === 'glass')!;
		const subject = variables.find(v => v.name === 'subject')!;
		const [modeId] = Object.keys(subject.valuesByMode);
		subject.setValueForMode(modeId, { color: { type: 'VARIABLE_ALIAS', id: legacyGlass.id }, opacity: 50 });

		expect(await applied('alpha({glass}, 50%)')).not.toHaveProperty('color');
	});

	it('reports an alias to a token that was not applied instead of linking it elsewhere', async () => {
		const { errors } = await applyToVariables({ _helpers: { brand: color('#0066FF') }, ui: { subject: color('{brand}') } });
		expect(errors.map(e => e.message)).toEqual(['Alias target not found: "brand"']);
	});
});
