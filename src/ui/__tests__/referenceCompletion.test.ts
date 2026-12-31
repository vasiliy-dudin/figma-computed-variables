import { describe, expect, it } from 'vitest';
import { CompletionContext } from '@codemirror/autocomplete';
import { json } from '@codemirror/lang-json';
import { EditorState } from '@codemirror/state';
import { completeReference } from '../editor/referenceCompletion';
import { tokenModel } from '../editor/tokenModel';

const CURSOR = '|';

function suggestionsAt(textWithCursor: string): string[] | null {
	const pos = textWithCursor.indexOf(CURSOR);
	const state = EditorState.create({ doc: textWithCursor.replace(CURSOR, ''), extensions: [json(), tokenModel] });
	return completeReference(new CompletionContext(state, pos, false))?.options.map(option => option.label) ?? null;
}

describe('completeReference', () => {
	it('lists tokens after an opening brace in a value', () => {
		const text = '{"base": {"gap": {"$type": "number", "$value": 8}, "big": {"$type": "number", "$value": "{ga|"}}}';
		expect(suggestionsAt(text)).toEqual(['gap', 'big']);
	});

	it('stays quiet at a brace of the JSON itself', () => {
		expect(suggestionsAt('{"base": {|}}')).toBeNull();
	});

	it('stays quiet after a finished reference', () => {
		expect(suggestionsAt('{"base": {"big": {"$type": "number", "$value": "{gap} |"}}}')).toBeNull();
	});
});
