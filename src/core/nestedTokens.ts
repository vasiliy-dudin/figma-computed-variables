import { TOKEN_SELF_KEY, TOKEN_TYPE_KEY } from './constants';
import { isExcluded } from './tokenUtils';
import type { ValidationError } from './types';

// Keys like $extensions hold data about the token, never tokens of their own.
const METADATA_KEY_PREFIX = '$';

type JsonRecord = Record<string, unknown>;

/**
 * Tokens written inside another token, next to its $type and $value. The schema drops keys it
 * does not know, so without this check they would vanish silently. Reads the JSON as written,
 * before the schema; returns one error per outer token. Other unknown keys, such as
 * $extensions, stay allowed.
 */
export function findNestedTokens(json: unknown): ValidationError[] {
	if (!isRecord(json)) return [];

	return Object.entries(json)
		.filter(([collection]) => !isExcluded(collection))
		.flatMap(([collection, group]) => findInNode(group, collection, []));
}

function findInNode(node: unknown, collection: string, path: string[]): ValidationError[] {
	if (!isRecord(node)) return [];

	if (TOKEN_TYPE_KEY in node) {
		const lost = Object.keys(node).filter(key => !key.startsWith(METADATA_KEY_PREFIX) && containsToken(node[key]));
		return lost.length === 0 ? [] : [nestedTokensError(collection, path.join('.'), lost)];
	}

	return Object.entries(node)
		.filter(([key]) => !isExcluded(key))
		.flatMap(([key, child]) => findInNode(child, collection, key === TOKEN_SELF_KEY ? path : [...path, key]));
}

function containsToken(value: unknown): boolean {
	return isRecord(value) && (TOKEN_TYPE_KEY in value || Object.values(value).some(containsToken));
}

function nestedTokensError(collection: string, token: string, lost: string[]): ValidationError {
	const names = lost.map(name => `"${name}"`).join(', ');
	return {
		collection,
		token,
		errorType: 'schema',
		message: `A token cannot contain other tokens (${names}). Move its own $type and $value into "${TOKEN_SELF_KEY}" to make it a group.`,
	};
}

function isRecord(value: unknown): value is JsonRecord {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
