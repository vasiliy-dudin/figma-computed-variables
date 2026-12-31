import { countColumn } from '@codemirror/state';
import type { EditorState, Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

/** What CodeMirror adds to the sides of a line. */
const LINE_PADDING = '8px';

/** Returns the length of the longest line in characters, with tabs counted at their full width. */
export function longestLine({ doc, tabSize }: EditorState): number {
	let longest = 0;
	for (const line of doc.iterLines()) longest = Math.max(longest, countColumn(line, tabSize));
	return longest;
}

/**
 * Keeps the horizontal scrollbar the same size while scrolling down. CodeMirror knows only the
 * width of the lines it has shown, so the bar would change at every longer one.
 */
export const stableWidth: Extension = EditorView.contentAttributes.compute(['doc'], state => ({
	style: `min-width: calc(${longestLine(state)}ch + ${LINE_PADDING})`,
}));
