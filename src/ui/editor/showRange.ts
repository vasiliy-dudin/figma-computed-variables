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
