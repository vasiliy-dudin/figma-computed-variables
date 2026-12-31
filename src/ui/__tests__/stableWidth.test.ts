import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { longestLine } from '../editor/stableWidth';

describe('longestLine', () => {
	it('finds the longest line wherever it stands', () => {
		expect(longestLine(EditorState.create({ doc: 'ab\nabcdef\nabc' }))).toBe(6);
	});

	it('counts a tab at its full width', () => {
		expect(longestLine(EditorState.create({ doc: '\tab', extensions: EditorState.tabSize.of(4) }))).toBe(6);
	});

	it('is zero for an empty text', () => {
		expect(longestLine(EditorState.create())).toBe(0);
	});
});
