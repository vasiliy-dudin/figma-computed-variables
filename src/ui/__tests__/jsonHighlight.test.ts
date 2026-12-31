import { describe, expect, it } from 'vitest';
import { json } from '@codemirror/lang-json';
import { EditorState } from '@codemirror/state';
import { HIGHLIGHT_CLASS, highlightRanges } from '../editor/jsonHighlight';

function highlighted(doc: string): Array<[string, string]> {
	const state = EditorState.create({ doc, extensions: [json()] });
	return highlightRanges(state, 0, doc.length).map(({ from, to, className }) => [doc.slice(from, to), className]);
}

describe('highlightRanges', () => {
	it('tells token names from service keys and their values', () => {
		expect(highlighted('{"primary": {"$type": "color", "$value": 8}}')).toEqual([
			['"primary"', HIGHLIGHT_CLASS.name],
			['"$type"', HIGHLIGHT_CLASS.service],
			['"color"', HIGHLIGHT_CLASS.service],
			['"$value"', HIGHLIGHT_CLASS.service],
			['8', HIGHLIGHT_CLASS.literal],
		]);
	});

	it('marks functions and references inside a value', () => {
		expect(highlighted('{"$value": "alpha({color.primary}, 18%)"}').slice(1)).toEqual([
			['"alpha({color.primary}, 18%)"', HIGHLIGHT_CLASS.literal],
			['alpha', HIGHLIGHT_CLASS.colorFunction],
			['{color.primary}', HIGHLIGHT_CLASS.reference],
		]);
	});
});
