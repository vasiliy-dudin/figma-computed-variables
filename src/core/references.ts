import { flattenTokenGroup } from './tokenUtils';
import type { TokenJSON, TokenMap } from './types';

const LENGTH_PER_TYPO = 4;
// Every search goes through all tokens. This many different wrong names are no longer typos, and
// in a large file searching for each of them would freeze typing.
const MAX_SEARCHES = 50;

export interface TokenReference {
	/** The shortest path that names this token and no other: with its collection only when needed. */
	path: string;
	fullPath: string;
	collection: string;
}

/** Lists every token with the path to write between braces. */
export function listReferences(json: TokenJSON, tokenMap: TokenMap): TokenReference[] {
	return Object.entries(json).flatMap(([collection, group]) =>
		[...flattenTokenGroup(group).keys()].map(barePath => {
			const fullPath = `${collection}.${barePath}`;
			const isBareEnough = !tokenMap.isAmbiguous(barePath) && tokenMap.resolveFullPath(barePath) === fullPath;
			return { path: isBareEnough ? barePath : fullPath, fullPath, collection };
		})
	);
}

/** Returns a suggestReference that searches once per misspelling: one wrong name can be written in many places. */
export function createReferenceSuggester(references: TokenReference[]): (misspelled: string) => string | undefined {
	const suggestions = new Map<string, string | undefined>();

	return (misspelled) => {
		if (!suggestions.has(misspelled) && suggestions.size < MAX_SEARCHES) {
			suggestions.set(misspelled, suggestReference(misspelled, references));
		}
		return suggestions.get(misspelled);
	};
}

/** Returns the existing path closest to a misspelled one, or undefined when none is close. */
export function suggestReference(misspelled: string, references: TokenReference[]): string | undefined {
	let closest: string | undefined;
	let closestDistance = Math.max(1, Math.floor(misspelled.length / LENGTH_PER_TYPO)) + 1;

	for (const { path, fullPath } of references) {
		for (const candidate of path === fullPath ? [path] : [path, fullPath]) {
			const distance = editDistance(misspelled, candidate, closestDistance);
			if (distance < closestDistance) {
				closest = candidate;
				closestDistance = distance;
			}
		}
	}
	return closest;
}

/** Levenshtein distance: how many letters to add, remove or change. Stops at the limit, since a longer distance is of no use. */
function editDistance(from: string, to: string, limit: number): number {
	if (Math.abs(from.length - to.length) >= limit) return limit;

	let previous = Array.from({ length: to.length + 1 }, (_, i) => i);
	for (let i = 1; i <= from.length; i++) {
		const current = [i];
		for (let j = 1; j <= to.length; j++) {
			const substitution = previous[j - 1] + (from[i - 1] === to[j - 1] ? 0 : 1);
			current.push(Math.min(substitution, previous[j] + 1, current[j - 1] + 1));
		}
		if (Math.min(...current) >= limit) return limit;
		previous = current;
	}
	return previous[to.length];
}
