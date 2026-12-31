import { describe, expect, it } from 'vitest';
import { basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import type { EditorView } from '@codemirror/view';
import { redoKeys } from '../editor/redoKeys';

const UNDO_KEY = 'Mod-z';

/** Stands in for the editor, which needs a browser: commands use only these two members. */
function createView(): EditorView {
	const view = {
		state: EditorState.create({ doc: 'a', extensions: [basicSetup, redoKeys] }),
		dispatch(transaction: { state: EditorState }): void {
			view.state = transaction.state;
		},
	};
	return view as unknown as EditorView;
}

function press(view: EditorView, key: string): boolean {
	const bindings = view.state.facet(keymap).flat().filter(binding => binding.key === key);
	return bindings.some(binding => binding.run?.(view) ?? false);
}

describe('redoKeys', () => {
	it.each(['Mod-Shift-z', 'Mod-y'])('%s brings back what was undone', key => {
		const view = createView();
		view.dispatch(view.state.update({ changes: { from: 1, insert: 'b' }, userEvent: 'input' }));
		press(view, UNDO_KEY);
		expect(view.state.doc.toString()).toBe('a');

		expect(press(view, key)).toBe(true);
		expect(view.state.doc.toString()).toBe('ab');
	});

	it('does nothing when nothing was undone', () => {
		expect(press(createView(), 'Mod-Shift-z')).toBe(false);
	});
});
