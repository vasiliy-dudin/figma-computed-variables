import { h } from 'preact';
import { Button, Checkbox, IconButton, IconClose16, Textbox } from '@create-figma-plugin/ui';
import {
	SearchQuery,
	closeSearchPanel,
	findNext,
	findPrevious,
	getSearchQuery,
	replaceAll,
	replaceNext,
	setSearchQuery,
} from '@codemirror/search';
import { runScopeHandlers } from '@codemirror/view';
import type { EditorView } from '@codemirror/view';
import { countMatches, matchLabel } from '@ui/editor/searchMatches';
import { tokenModel } from '@ui/editor/tokenModel';
import { findRenameTarget } from '@ui/editor/tokenRename';
import type { RenameTarget } from '@ui/editor/tokenRename';

type QueryChange = Partial<Pick<SearchQuery, 'search' | 'replace' | 'caseSensitive' | 'wholeWord' | 'regexp'>>;

interface SearchPanelProps {
	view: EditorView;
	onRename: (target: RenameTarget) => void;
}

/** Find and replace, shown by the editor above the text. */
export function SearchPanel({ view, onRename }: SearchPanelProps) {
	const query = getSearchQuery(view.state);
	const matches = countMatches(view.state, query);
	const hasNoMatches = matches.total === 0;
	const { json, isCurrent } = view.state.field(tokenModel);
	const renameTarget = isCurrent && !query.regexp ? findRenameTarget(json, view.state.doc.toString(), query.search) : null;

	function changeQuery(change: QueryChange): void {
		const { search, replace, caseSensitive, wholeWord, regexp } = query;
		const next = new SearchQuery({ search, replace, caseSensitive, wholeWord, regexp, ...change });
		view.dispatch({ effects: setSearchQuery.of(next) });
	}

	function handleShortcut(event: KeyboardEvent): void {
		if (!runScopeHandlers(view, event, 'search-panel')) return;
		event.preventDefault();
		event.stopPropagation();
	}

	function handleFindKeyDown(event: KeyboardEvent): void {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		(event.shiftKey ? findPrevious : findNext)(view);
	}

	function handleReplaceKeyDown(event: KeyboardEvent): void {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		replaceNext(view);
	}

	return (
		// Capture: on Escape the package's Textbox drops focus first, and the editor would not get it back.
		<div class="search-panel" onKeyDownCapture={handleShortcut}>
			<div class="search-row">
				<label class="search-label" for="search-find">Find</label>
				<div class="search-field">
					<Textbox
						id="search-find"
						placeholder="Find"
						main-field="true"
						value={query.search}
						onValueInput={(search: string) => changeQuery({ search })}
						onKeyDown={handleFindKeyDown}
					/>
				</div>
				<span class="search-count" aria-live="polite">{matchLabel(query, matches)}</span>
				<Button secondary disabled={hasNoMatches} onClick={() => findPrevious(view)}>Previous</Button>
				<Button secondary disabled={hasNoMatches} onClick={() => findNext(view)}>Next</Button>
				<IconButton aria-label="Close" title="Close" onClick={() => closeSearchPanel(view)}>
					<IconClose16 />
				</IconButton>
			</div>
			<div class="search-row">
				<label class="search-label" for="search-replace">Replace with</label>
				<div class="search-field">
					<Textbox
						id="search-replace"
						placeholder="Replace with"
						value={query.replace}
						onValueInput={(replace: string) => changeQuery({ replace })}
						onKeyDown={handleReplaceKeyDown}
					/>
				</div>
				<Button secondary disabled={hasNoMatches} onClick={() => replaceNext(view)}>Replace</Button>
				<Button secondary disabled={hasNoMatches} onClick={() => replaceAll(view)}>Replace all</Button>
			</div>
			<div class="search-options">
				<Checkbox value={query.caseSensitive} onValueChange={(caseSensitive: boolean) => changeQuery({ caseSensitive })}>Match case</Checkbox>
				<Checkbox value={query.wholeWord} onValueChange={(wholeWord: boolean) => changeQuery({ wholeWord })}>Whole words</Checkbox>
				<Checkbox value={query.regexp} onValueChange={(regexp: boolean) => changeQuery({ regexp })}>Regular expression</Checkbox>
			</div>
			{renameTarget && (
				<div class="hint">
					<span class="hint-text">{renameTarget.path} is a token. Rename it everywhere?</span>
					<Button secondary onClick={() => onRename(renameTarget)}>Rename token</Button>
				</div>
			)}
		</div>
	);
}
