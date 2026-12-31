import type { SearchQuery } from '@codemirror/search';
import type { EditorState } from '@codemirror/state';

// Counting runs on every keystroke in the search field, so a very common letter must not freeze it.
const MAX_COUNTED_MATCHES = 1000;

export interface MatchCount {
	total: number;
	/** 1-based number of the selected match, 0 when no match is selected. */
	current: number;
}

/** Returns how many matches the query has and which of them is selected. */
export function countMatches(state: EditorState, query: SearchQuery): MatchCount {
	const count: MatchCount = { total: 0, current: 0 };
	if (!query.valid) return count;

	const { from, to } = state.selection.main;
	const cursor = query.getCursor(state);
	for (let match = cursor.next(); !match.done && count.total < MAX_COUNTED_MATCHES; match = cursor.next()) {
		count.total++;
		if (match.value.from === from && match.value.to === to) count.current = count.total;
	}
	return count;
}

/** Returns the text next to the search field, such as "2 of 5". */
export function matchLabel(query: SearchQuery, { total, current }: MatchCount): string {
	if (query.search === '') return '';
	if (!query.valid) return 'Not valid';
	if (total === 0) return 'Not found';

	const totalLabel = total === MAX_COUNTED_MATCHES ? `${total}+` : String(total);
	return current === 0 ? `${totalLabel} found` : `${current} of ${totalLabel}`;
}
