import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { guideColumns, indentStep } from '../editor/indentGuides';

function stateOf(value: unknown, indent: number | string): EditorState {
	return EditorState.create({ doc: JSON.stringify(value, null, indent), extensions: EditorState.tabSize.of(4) });
}

const NESTED = { a: { b: { c: 1 } } };

describe('indentStep', () => {
	it.each([[2, 2], [4, 4], ['\t', 4]])('reads the step from a text indented with %j', (indent, step) => {
		expect(indentStep(stateOf(NESTED, indent))).toBe(step);
	});

	it('ignores one line with a wrong indent', () => {
		expect(indentStep(EditorState.create({ doc: '{\n  "a": {\n    "b": 1\n  },\n "c": 2,\n  "d": 3\n}' }))).toBe(2);
	});
});

describe('guideColumns', () => {
	it('follows the indent of a line', () => {
		const state = stateOf(NESTED, 2);
		expect([1, 2, 3, 4, 5].map(line => guideColumns(state, line))).toEqual([0, 2, 4, 6, 4]);
	});

	it('goes on through empty lines', () => {
		const state = EditorState.create({ doc: '{\n\n  "a": 1\n\n}' });
		expect([2, 4].map(line => guideColumns(state, line))).toEqual([2, 2]);
	});

	it('is zero when the whole text is empty', () => {
		expect(guideColumns(EditorState.create({ doc: '\n\n' }), 2)).toBe(0);
	});
});
