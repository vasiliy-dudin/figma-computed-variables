import { h, render } from 'preact';
import { search, setSearchQuery } from '@codemirror/search';
import type { Extension } from '@codemirror/state';
import type { EditorView, Panel, ViewUpdate } from '@codemirror/view';
import { SearchPanel } from '@ui/components/SearchPanel';

function createSearchPanel(view: EditorView): Panel {
	const dom = document.createElement('div');
	const show = () => render(<SearchPanel view={view} />, dom);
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
export const searchPanel: Extension = search({ createPanel: createSearchPanel });
