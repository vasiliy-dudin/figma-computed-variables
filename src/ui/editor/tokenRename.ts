import { StateEffect } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { TokenRename } from '@core/messages';
import { createTokenMap, flattenTokenGroup } from '@core/tokenUtils';
import type { TokenJSON } from '@core/types';
import { parseTokens } from './tokenModel';
import { findPositions, findReferences, readKey } from './tokenPositions';
import type { TextRange } from './tokenPositions';

/** A token that can be renamed: only its own name changes, and it stays in its group. */
export interface RenameTarget {
	collection: string;
	path: string;
	/** The last part of the path, as its key in the JSON. */
	name: string;
}

interface TextChange extends TextRange {
	insert: string;
}

export interface RenamePlan {
	rename: TokenRename;
	keyChange: TextChange;
	referenceChanges: TextChange[];
}

// These would split the name, end a reference early, or hide the token from Apply.
const FORBIDDEN_CHARACTERS = /[./{}"\\]/;
const FORBIDDEN_START = /^[_$]/;

/** Returns the one token that the search text names by its path or its own name, or null. */
export function findRenameTarget(json: TokenJSON, jsonText: string, search: string): RenameTarget | null {
	if (search === '') return null;

	const tokens = Object.entries(json).flatMap(([collection, group]) =>
		[...flattenTokenGroup(group).keys()].map(path => ({ collection, path }))
	);
	const byPath = tokens.filter(({ collection, path }) => path === search || `${collection}.${path}` === search);
	const found = byPath.length > 0 ? byPath : tokens.filter(({ path }) => path.endsWith(`.${search}`));
	if (found.length !== 1) return null;

	const [{ collection, path }] = found;
	const key = findPositions(jsonText).paths.get(`${collection}.${path}`);
	const name = key && readKey(jsonText.slice(key.from, key.to));
	// The key of a token that is a group as well is $self: renaming it would not rename the token.
	return name && path.endsWith(name) ? { collection, path, name } : null;
}

/** Returns why the token cannot have this name, or null when it can. */
export function describeNameProblem(jsonText: string, target: RenameTarget, newName: string): string | null {
	if (FORBIDDEN_CHARACTERS.test(newName)) return 'A name cannot contain . / { } " or \\';
	if (FORBIDDEN_START.test(newName)) return 'A name cannot start with _ or $';

	const newPath = pathWithName(target, newName);
	const isTaken = newName !== target.name && findPositions(jsonText).paths.has(`${target.collection}.${newPath}`);
	return isTaken ? `${newPath} already exists` : null;
}

/** Returns how many times other tokens refer to this one. */
export function countReferences(jsonText: string, { collection, path }: RenameTarget): number {
	const json = parseTokens(jsonText);
	if (!json) return 0;
	const tokenMap = createTokenMap(json);
	return findReferences(jsonText).filter(reference => tokenMap.resolveFullPath(reference.path) === `${collection}.${path}`).length;
}

/** Returns the text changes that rename a token and keep every reference leading to the same token as before. */
export function planRename(jsonText: string, target: RenameTarget, newName: string): RenamePlan | null {
	const { collection, path } = target;
	const oldFullPath = `${collection}.${path}`;
	const newPath = pathWithName(target, newName);
	const key = findPositions(jsonText).paths.get(oldFullPath);
	if (!key) return null;

	const keyChange = { ...key, insert: JSON.stringify(newName) };
	const before = parseTokens(jsonText);
	const after = parseTokens(jsonText.slice(0, key.from) + keyChange.insert + jsonText.slice(key.to));
	if (!before || !after) return null;

	const oldMap = createTokenMap(before);
	const newMap = createTokenMap(after);
	const referenceChanges = findReferences(jsonText).flatMap(({ path: written, from, to }): TextChange[] => {
		const fullPath = oldMap.resolveFullPath(written);
		if (!fullPath) return [];
		const isTarget = fullPath === oldFullPath;
		const newFullPath = isTarget ? `${collection}.${newPath}` : fullPath;
		const newBarePath = isTarget ? newPath : written;
		// Another collection may have a token with the new name: then the collection must be written.
		const canStayBare = written !== fullPath && newMap.resolveFullPath(newBarePath) === newFullPath;
		const reference = canStayBare ? newBarePath : newFullPath;
		return reference === written ? [] : [{ from, to, insert: JSON.stringify(reference).slice(1, -1) }];
	});
	return { rename: { collection, from: path, to: newPath }, keyChange, referenceChanges };
}

function pathWithName({ path, name }: RenameTarget, newName: string): string {
	return path.slice(0, path.length - name.length) + newName;
}

const tokenRenamed = StateEffect.define<TokenRename>();

/** Writes the rename into the text as one step of undo, and shows the renamed token. */
export function applyRename(view: EditorView, { rename, keyChange, referenceChanges }: RenamePlan): void {
	const changes = view.state.changes([keyChange, ...referenceChanges]);
	view.dispatch({
		changes,
		selection: { anchor: changes.mapPos(keyChange.from, -1) },
		effects: tokenRenamed.of(rename),
		scrollIntoView: true,
		userEvent: 'input',
	});
}

/**
 * Calls onRename when undo or redo changes a renamed token's name in the text, so that its variable
 * follows. Otherwise the next Apply would create a second variable under the old name.
 */
export function followUndoneRenames(onRename: (rename: TokenRename) => void): Extension {
	// Each one is what would bring the variable to its other name.
	const reversals: TokenRename[] = [];

	return EditorView.updateListener.of(({ state, transactions }) => {
		for (const transaction of transactions) {
			for (const effect of transaction.effects) {
				if (effect.is(tokenRenamed)) reversals.push(reverse(effect.value));
			}
		}
		if (!transactions.some(transaction => transaction.isUserEvent('undo') || transaction.isUserEvent('redo'))) return;

		const { paths } = findPositions(state.doc.toString());
		reversals.forEach((reversal, i) => {
			const { collection, from, to } = reversal;
			if (paths.has(`${collection}.${from}`) || !paths.has(`${collection}.${to}`)) return;
			onRename(reversal);
			reversals[i] = reverse(reversal);
		});
	});
}

/** Returns whether both give the same token the same new name. */
export function isSameRename(a: TokenRename, b: TokenRename): boolean {
	return a.collection === b.collection && a.from === b.from && a.to === b.to;
}

function reverse({ collection, from, to }: TokenRename): TokenRename {
	return { collection, from: to, to: from };
}
