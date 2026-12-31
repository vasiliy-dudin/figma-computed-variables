import { describe, expect, it } from 'vitest';
import { SearchQuery } from '@codemirror/search';
import { EditorState } from '@codemirror/state';
import { countMatches, matchLabel } from '../editor/searchMatches';

function labelFor(doc: string, config: ConstructorParameters<typeof SearchQuery>[0], selection = { anchor: 0, head: 0 }): string {
	const query = new SearchQuery(config);
	return matchLabel(query, countMatches(EditorState.create({ doc, selection }), query));
}

describe('matchLabel', () => {
	it('is empty before anything is typed', () => {
		expect(labelFor('a b a', { search: '' })).toBe('');
	});

	it('counts matches when none is selected', () => {
		expect(labelFor('a b a', { search: 'a' })).toBe('2 found');
	});

	it('numbers the selected match', () => {
		expect(labelFor('a b a', { search: 'a' }, { anchor: 4, head: 5 })).toBe('2 of 2');
	});

	it('says when there is no match', () => {
		expect(labelFor('a b a', { search: 'c' })).toBe('Not found');
	});

	it('says when a regular expression is not valid', () => {
		expect(labelFor('a b a', { search: '(', regexp: true })).toBe('Not valid');
	});

	it('stops counting at a limit', () => {
		expect(labelFor('a'.repeat(3000), { search: 'a' })).toBe('1000+ found');
	});
});
