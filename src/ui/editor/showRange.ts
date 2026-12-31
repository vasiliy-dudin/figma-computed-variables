import { EditorView } from '@codemirror/view';
import type { TextRange } from './tokenPositions';

/** Selects the range, scrolls it to the middle and moves the focus to the editor. */
export function showRange(view: EditorView, { from, to }: TextRange): void {
	view.dispatch({
		selection: { anchor: from, head: to },
		effects: EditorView.scrollIntoView(from, { y: 'center' }),
	});
	view.focus();
}

/** Replaces the range as if the user had typed it, so undo works, and shows the result. */
export function replaceRange(view: EditorView, { from, to }: TextRange, text: string): void {
	view.dispatch({ changes: { from, to, insert: text }, userEvent: 'input' });
	showRange(view, { from, to: from + text.length });
}
