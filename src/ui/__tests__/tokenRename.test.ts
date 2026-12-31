import { describe, expect, it } from 'vitest';
import { countReferences, describeNameProblem, findRenameTarget, planRename } from '../editor/tokenRename';
import type { RenameTarget } from '../editor/tokenRename';
import { parseTokens } from '../editor/tokenModel';
import { validateText } from '../validateText';

const TEXT = JSON.stringify({
	base: {
		color: { primary: { $type: 'color', $value: '#0000FF', $description: 'Like {color.primary}' }, accent: { $type: 'color', $value: '#FF0000' } },
		gap: { $self: { $type: 'number', $value: 8 }, small: { $type: 'number', $value: 4 } },
	},
	semantic: {
		color: {
			brand: { $type: 'color', $value: '#00FF00' },
			link: { $type: 'color', $value: { Light: '{color.primary}', Dark: 'alpha({base.color.primary}, 50%)' } },
			other: { $type: 'color', $value: '{color.brand}' },
			accent: { $type: 'color', $value: '{base.color.accent}' },
		},
	},
}, null, 2);

const PRIMARY: RenameTarget = { collection: 'base', path: 'color.primary', name: 'primary' };

function find(search: string): RenameTarget | null {
	const json = parseTokens(TEXT);
	return json && findRenameTarget(json, TEXT, search);
}

function rename(target: RenameTarget, newName: string): string {
	const plan = planRename(TEXT, target, newName);
	if (!plan) throw new Error('No plan');
	return [plan.keyChange, ...plan.referenceChanges]
		.sort((a, b) => b.from - a.from)
		.reduce((text, { from, to, insert }) => text.slice(0, from) + insert + text.slice(to), TEXT);
}

describe('findRenameTarget', () => {
	it.each(['color.primary', 'base.color.primary', 'primary'])('finds the token named %j', search => {
		expect(find(search)).toEqual(PRIMARY);
	});

	it.each([
		['part of a name', 'prim'],
		['a group', 'color'],
		['a path in two collections', 'color.accent'],
		['a token that is a group as well', 'gap'],
		['nothing', ''],
	])('finds no token for %s', (_name, search) => {
		expect(find(search)).toBeNull();
	});
});

describe('planRename', () => {
	it('renames the key and every reference, in both spellings, and nothing else', () => {
		const expected = TEXT
			.replace('"primary": {', '"main": {')
			.replace('"{color.primary}"', '"{color.main}"')
			.replace('{base.color.primary}', '{base.color.main}');
		expect(rename(PRIMARY, 'main')).toBe(expected);
		expect(countReferences(TEXT, PRIMARY)).toBe(2);
	});

	it('writes the collection where the new name exists in another one', () => {
		const renamed = rename(PRIMARY, 'brand');
		expect(renamed).toContain('"Light": "{base.color.brand}"');
		expect(renamed).toContain('"$value": "{semantic.color.brand}"');
		expect(validateText(renamed).errors).toEqual([]);
	});
});

describe('describeNameProblem', () => {
	it.each([
		['main', null],
		['primary', null],
		['accent', 'color.accent already exists'],
		['a.b', 'A name cannot contain . / { } " or \\'],
		['_main', 'A name cannot start with _ or $'],
	])('checks %j', (newName, problem) => {
		expect(describeNameProblem(TEXT, PRIMARY, newName)).toBe(problem);
	});
});
