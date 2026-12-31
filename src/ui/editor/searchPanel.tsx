import { h, render } from 'preact';
import { search, setSearchQuery } from '@codemirror/search';
import type { Extension } from '@codemirror/state';
import type { EditorView, Panel, ViewUpdate } from '@codemirror/view';
import { SearchPanel } from '@ui/components/SearchPanel';
import type { RenameTarget } from './tokenRename';

type RenameHandler = (target: RenameTarget) => void;

function createSearchPanel(view: EditorView, onRename: RenameHandler): Panel {
	const dom = document.createElement('div');
	const show = () => render(<SearchPanel view={view} onRename={onRename} />, dom);
	show();

	return {
		dom,
		top: true,
		mount: () => dom.querySelector<HTMLInputElement>('[main-field]')?.focus(),
		update(update: ViewUpdate) {
			const isQueryChanged = update.transactions.some(tr => tr.effects.some(effect => effect.is(setSearchQuery)));
			if (isQueryChanged || update.docChanged || update.selectionSet) show();
		},
		destroy: () => render(null, dom),
	};
}

/** Replaces CodeMirror's search form with one built from the Figma UI package. */
export function searchPanel(onRename: RenameHandler): Extension {
	return search({ createPanel: view => createSearchPanel(view, onRename) });
}
