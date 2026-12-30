import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TokenJSON } from '@core/types';
import { validate } from '@core/validator';
import { importVariablesToJSON } from '../variableReader';
import { applyToVariables } from '../variableWriter';
import { buildImportPaths, toReferencePath } from '../importPaths';
import { activateEmptyFileMock, snapshot } from './writerTestKit';

const color = (value: string) => ({ $type: 'color', $value: value }) as const;

describe('Import → Apply with the same path in several collections', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	async function expectUnchangedByRoundTrip(json: TokenJSON): Promise<TokenJSON> {
		const file = activateEmptyFileMock();
		expect((await applyToVariables(json)).errors).toEqual([]);
		const before = snapshot(file);

		const imported = await importVariablesToJSON();
		expect(validate(imported).errors).toBeUndefined();
		expect((await applyToVariables(imported)).errors).toEqual([]);
		expect(snapshot(file)).toEqual(before);
		return imported;
	}

	// {color.primary} used to come back linked to "foundation", the first collection that has it.
	it('keeps an alias and a composed colour linked to the collection they came from', async () => {
		const imported = await expectUnchangedByRoundTrip({
			foundation: { color: { primary: color('#0066FF') } },
			semantic: { color: { primary: color('#FF0000') } },
			components: { bg: color('{semantic.color.primary}'), hover: color('alpha({semantic.color.primary}, 50%)') },
		});
		expect(imported.components).toMatchObject({
			bg: { $value: '{semantic.color.primary}' },
			hover: { $value: 'alpha({semantic.color.primary}, 50%)' },
		});
	});

	it('keeps an alias whose path starts with the name of another collection', async () => {
		await expectUnchangedByRoundTrip({
			color: { accent: color('#00FF00') },
			foundation: { color: { primary: color('#0066FF') } },
			components: { bg: color('{foundation.color.primary}') },
		});
	});

	it('keeps an alias into a collection whose name contains a dot', async () => {
		await expectUnchangedByRoundTrip({
			foundation: { color: { primary: color('#0066FF') } },
			'Brand 2.0': { color: { primary: color('#FF0000') } },
			components: { bg: color('{Brand 2.0.color.primary}') },
		});
	});

	it('keeps bare paths where they are unambiguous', async () => {
		const imported = await expectUnchangedByRoundTrip({
			foundation: { color: { primary: color('#0066FF') } },
			components: { bg: color('{color.primary}') },
		});
		expect(imported.components).toMatchObject({ bg: { $value: '{color.primary}' } });
	});
});

describe('toReferencePath — library variables', () => {
	const variable = (id: string, name: string, variableCollectionId: string): Variable =>
		({ id, name, variableCollectionId }) as unknown as Variable;
	const paths = buildImportPaths(
		[{ id: 'local', name: 'foundation' } as unknown as VariableCollection],
		[variable('1', 'color/primary', 'local')]
	);

	it('does not name a library variable like a local one', () => {
		expect(toReferencePath(variable('lib-1', 'color/primary', 'library'), paths)).toBe('unresolved-variable:lib-1');
	});

	it('names a library variable that a local extended collection lists', () => {
		const inherited = variable('lib-3', 'color/inherited', 'library');
		const extendedPaths = buildImportPaths([{ id: 'extension', name: 'brand' } as unknown as VariableCollection], [inherited]);
		expect(toReferencePath(inherited, extendedPaths)).toBe('color.inherited');
	});

	it('names other library variables as before', () => {
		expect(toReferencePath(variable('lib-2', 'color/remote', 'library'), paths)).toBe('color.remote');
	});
});
