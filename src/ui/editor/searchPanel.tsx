import { h, render } from 'preact';
import { closeSearchPanel, openSearchPanel, search, searchPanelOpen, setSearchQuery } from '@codemirror/search';
import type { Extension } from '@codemirror/state';
import type { EditorView, Panel, ViewUpdate } from '@codemirror/view';
import { SearchPanel } from '@ui/components/SearchPanel';
import type { RenameTarget } from './tokenRename';

interface SearchPanelEvents {
	onRename: (target: RenameTarget) => void;
	/** Also called when a shortcut opens or closes the panel. */
	onOpenChange: (isOpen: boolean) => void;
}

function createSearchPanel(view: EditorView, { onRename, onOpenChange }: SearchPanelEvents): Panel {
	const dom = document.createElement('div');
	const show = () => render(<SearchPanel view={view} onRename={onRename} />, dom);
	show();

	return {
		dom,
		top: true,
		mount() {
			dom.querySelector<HTMLInputElement>('[main-field]')?.focus();
			onOpenChange(true);
		},
		update(update: ViewUpdate) {
			const isQueryChanged = update.transactions.some(tr => tr.effects.some(effect => effect.is(setSearchQuery)));
			if (isQueryChanged || update.docChanged || update.selectionSet) show();
		},
		destroy() {
			render(null, dom);
			onOpenChange(false);
		},
	};
}

/** Replaces CodeMirror's search form with one built from the Figma UI package. */
export function searchPanel(events: SearchPanelEvents): Extension {
	return search({ createPanel: view => createSearchPanel(view, events) });
}

/** Opens the search panel, or closes it and returns the cursor to the text. */
export function toggleSearchPanel(view: EditorView): void {
	if (!searchPanelOpen(view.state)) {
		openSearchPanel(view);
		return;
	}
	closeSearchPanel(view);
	view.focus();
}
