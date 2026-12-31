import { describe, expect, it } from 'vitest';
import { createReferenceSuggester, listReferences, suggestReference } from '../references';
import { createTokenMap } from '../tokenUtils';
import type { TokenJSON } from '../types';

const JSON_TOKENS: TokenJSON = {
	foundation: {
		color: { surface: { $type: 'color', $value: '#FFFFFF' }, text: { $type: 'color', $value: '#000000' } },
		spacing: { base: { $type: 'number', $value: 8 } },
	},
	semantic: { color: { text: { $type: 'color', $value: '#111111' } } },
};
const references = listReferences(JSON_TOKENS, createTokenMap(JSON_TOKENS));

describe('listReferences', () => {
	it('adds the collection only to paths that several collections have', () => {
		expect(references.map(reference => reference.path)).toEqual([
			'color.surface',
			'foundation.color.text',
			'spacing.base',
			'semantic.color.text',
		]);
	});
});

describe('suggestReference', () => {
	it.each([
		['color.surfce', 'color.surface'],
		['spacing.bse', 'spacing.base'],
		['foundation.spacing.bse', 'foundation.spacing.base'],
	])('finds the token meant by %j', (misspelled, expected) => {
		expect(suggestReference(misspelled, references)).toBe(expected);
	});

	it('suggests nothing when no token is close', () => {
		expect(suggestReference('radius.large', references)).toBeUndefined();
	});

	it('suggests nothing when the name is much shorter or longer', () => {
		expect(suggestReference('color', references)).toBeUndefined();
		expect(suggestReference('color.surface.background', references)).toBeUndefined();
	});
});

describe('createReferenceSuggester', () => {
	it('gives the same answer for a name written in many places', () => {
		const suggest = createReferenceSuggester(references);
		expect([suggest('color.surfce'), suggest('radius.large'), suggest('color.surfce')]).toEqual(['color.surface', undefined, 'color.surface']);
	});

	it('stops searching after too many different names, but keeps the answers it has', () => {
		const suggest = createReferenceSuggester(references);
		suggest('color.surfce');
		for (let i = 0; i < 100; i++) suggest(`unknown${i}`);
		expect([suggest('color.surfce'), suggest('spacing.bse')]).toEqual(['color.surface', undefined]);
	});
});
