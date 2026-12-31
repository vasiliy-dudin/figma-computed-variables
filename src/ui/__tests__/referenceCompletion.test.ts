import { describe, expect, it } from 'vitest';
import { CompletionContext } from '@codemirror/autocomplete';
import { json } from '@codemirror/lang-json';
import { ensureSyntaxTree } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import type { TransactionSpec } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { completeReference } from '../editor/referenceCompletion';
import { tokenModel } from '../editor/tokenModel';

const CURSOR = '|';
// Without it, a busy computer could run out of the editor's own short time for reading the text.
const MAX_PARSE_MS = 2000;

function contextAt(textWithCursor: string): CompletionContext {
	const pos = textWithCursor.indexOf(CURSOR);
	const state = EditorState.create({ doc: textWithCursor.replace(CURSOR, ''), extensions: [json(), tokenModel] });
	ensureSyntaxTree(state, state.doc.length, MAX_PARSE_MS);
	return new CompletionContext(state, pos, false);
}

function suggestionsAt(textWithCursor: string): string[] | null {
	return completeReference(contextAt(textWithCursor))?.options.map(option => option.label) ?? null;
}

/** The text after the user accepts a suggestion, with the cursor in it. */
function acceptAt(textWithCursor: string, label: string): string {
	const context = contextAt(textWithCursor);
	const result = completeReference(context);
	const option = result?.options.find(candidate => candidate.label === label);
	if (!result || typeof option?.apply !== 'function') throw new Error(`No suggestion ${label}`);

	let { state } = context;
	const view = { state, dispatch: (spec: TransactionSpec) => { state = state.update(spec).state; } };
	option.apply(view as EditorView, option, result.from, context.pos);
	const { head } = state.selection.main;
	return state.sliceDoc(0, head) + CURSOR + state.sliceDoc(head);
}

const valueText = (value: string) => `{"base": {"gap": {"$type": "number", "$value": 8}, "big": {"$type": "number", "$value": "${value}"}}}`;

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

	it.each([
		['closes an open reference', '{g|', '{gap}|'],
		['uses the brace that is there', '{g|}', '{gap}|'],
		['replaces the rest of a reference around the cursor', '{b|ig} * 2', '{gap}| * 2'],
		['leaves the text after an open reference', '{g| * 2 + {big}', '{gap}| * 2 + {big}'],
		['leaves the text up to the closing quote', 'alpha({g|, 18%)', 'alpha({gap}|, 18%)'],
	])('%s', (_name, before, after) => {
		expect(acceptAt(valueText(before), 'gap')).toBe(valueText(after));
	});
});
