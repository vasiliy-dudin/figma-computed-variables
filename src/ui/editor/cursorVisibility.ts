import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

/** Keeps the line being typed in view when the list of problems opens and takes room from the editor. */
export function keepCursorVisible(): Extension {
	let previousHeight = 0;

	return EditorView.updateListener.of(({ view, geometryChanged }) => {
		if (!geometryChanged) return;

		const { clientHeight, scrollTop } = view.scrollDOM;
		const cursor = view.state.selection.main.head;
		const cursorBottom = view.lineBlockAt(cursor).bottom - scrollTop;
		const wasVisible = cursorBottom > 0 && cursorBottom <= previousHeight;
		previousHeight = clientHeight;

		if (view.hasFocus && wasVisible && cursorBottom > clientHeight) {
			view.dispatch({ effects: EditorView.scrollIntoView(cursor) });
		}
	});
}
