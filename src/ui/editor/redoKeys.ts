import type { Extension } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import type { EditorView } from '@codemirror/view';

/** CodeMirror's own redo key on macOS. No other command has it, so it tells the redo command from the rest. */
const REDO_KEY_ON_MAC = 'Mod-Shift-z';
const REDO_KEYS = [REDO_KEY_ON_MAC, 'Mod-y'];

function redo(view: EditorView): boolean {
	const binding = view.state.facet(keymap).flat().find(({ mac }) => mac === REDO_KEY_ON_MAC);
	return binding?.run?.(view) ?? false;
}

/** Both usual redo keys on every system: CodeMirror has only Ctrl+Y on Windows and only Cmd+Shift+Z on macOS. */
export const redoKeys: Extension = keymap.of(REDO_KEYS.map(key => ({ key, run: redo, preventDefault: true })));
