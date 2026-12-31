import { TokenJSON, Token, TokenGroup, TokenMap, TokenValue, ModeValues, ValidationError } from './types';
import { nestifyFlatPathsOrdered, toTokenGroup } from './orderedTokenTree';

/**
 * Type guard: returns true if value is a Token (has $type), not a nested group
 */
export function isToken(value: Token | TokenGroup): value is Token {
	return '$type' in value;
}

/** Returns true if a JSON key should be excluded from Figma output (starts with '_') */
export function isExcluded(name: string): boolean {
	return name.startsWith('_');
}

/**
 * Recursively flatten a TokenGroup into a map of dot-separated paths → Token.
 * e.g. { color: { primary: { $type, $value } } } → Map { "color.primary" → Token }
 */
export function flattenTokenGroup(group: TokenGroup, prefix: string = ''): Map<string, Token> {
	const result = new Map<string, Token>();
	const traverse = (node: TokenGroup, currentPath: string) => {
		if (node.$self && currentPath) {
			result.set(currentPath, node.$self);
		}
		for (const [key, value] of Object.entries(node)) {
			if (key === '$self' || value === undefined) continue;
			const nextPath = currentPath ? `${currentPath}.${key}` : key;
			if (isToken(value)) {
				result.set(nextPath, value);
			} else {
				traverse(value, nextPath);
			}
		}
	};
	traverse(group, prefix);
	return result;
}

/**
 * Convert a flat Map<dotPath, Token> back into a nested TokenGroup.
 * e.g. Map { "color.primary" → Token } → { color: { primary: Token } }
 */
export function nestifyFlatPaths(flat: Map<string, Token>): TokenGroup {
	return toTokenGroup(nestifyFlatPathsOrdered(flat));
}

/**
 * Expand a token $value to a full mode-keyed record.
 * If value is already a record, return it as-is.
 * If value is a scalar shorthand, replicate it for each mode name.
 */
export function normalizeModeValues(value: TokenValue, modeNames: string[]): ModeValues {
	if (typeof value === 'string' || typeof value === 'number') {
		const result: ModeValues = {};
		for (const mode of modeNames) {
			result[mode] = value;
		}
		return result;
	}
	return value;
}

/** Collapse ModeValues with ≤1 entry back to TokenValue form. */
export function condenseModeValues(value: ModeValues): TokenValue {
	const entries = Object.entries(value);
	if (entries.length === 0) {
		return {};
	}
	if (entries.length === 1) {
		return entries[0][1];
	}
	return value;
}

/**
 * Build a map from bare token path → list of collection names that define it.
 * Used to detect ambiguous bare-path aliases.
 */
function buildBarePathCollectionsMap(json: TokenJSON): Map<string, string[]> {
	const result = new Map<string, string[]>();
	for (const [collectionName, group] of Object.entries(json)) {
		if (isExcluded(collectionName)) continue;
		for (const tokenPath of flattenTokenGroup(group).keys()) {
			const existing = result.get(tokenPath);
			if (existing) {
				existing.push(collectionName);
			} else {
				result.set(tokenPath, [collectionName]);
			}
		}
	}
	return result;
}

/**
 * Create a TokenMap for efficient token lookups
 */
export function createTokenMap(json: TokenJSON): TokenMap {
	const map = new Map<string, Token>();
	const fullPathByBare = new Map<string, string>();
	const collectionsMap = buildBarePathCollectionsMap(json);
	const ambiguousBare = new Set(
		[...collectionsMap.entries()]
			.filter(([, cols]) => cols.length > 1)
			.map(([tokenPath]) => tokenPath)
	);

	for (const [collectionName, group] of Object.entries(json)) {
		for (const [tokenPath, token] of flattenTokenGroup(group)) {
			const fullPath = `${collectionName}.${tokenPath}`;
			map.set(fullPath, token);
			// An excluded collection is a helper: it must not take a bare path from an applied one.
			const isShadowed = isExcluded(collectionName) && collectionsMap.has(tokenPath);
			if (!ambiguousBare.has(tokenPath) && !isShadowed) {
				fullPathByBare.set(tokenPath, fullPath);
			}
		}
	}

	const resolveFullPath = (path: string): string | undefined => (map.has(path) ? path : fullPathByBare.get(path));

	return {
		resolveFullPath,
		isAmbiguous(path: string) {
			return ambiguousBare.has(path);
		},
		get(path: string) {
			return map.get(resolveFullPath(path) ?? path);
		},
		has(path: string) {
			return resolveFullPath(path) !== undefined;
		},
	};
}

/** Every token path prefixed with its collection, as a full reference spells it. */
function collectFullPaths(json: TokenJSON): Set<string> {
	const result = new Set<string>();
	for (const [collectionName, group] of Object.entries(json)) {
		for (const tokenPath of flattenTokenGroup(group).keys()) {
			result.add(`${collectionName}.${tokenPath}`);
		}
	}
	return result;
}

/**
 * Detect ambiguous bare-path aliases — references without a collection, such as {name} or
 * {group.name}, that match tokens in more than one collection. Apply would link them to
 * whichever collection comes first. A path that is also some token's full path is not ambiguous.
 */
export function detectAmbiguousAliases(json: TokenJSON): ValidationError[] {
	const collectionsMap = buildBarePathCollectionsMap(json);
	const ambiguous = new Set(
		[...collectionsMap.entries()]
			.filter(([, cols]) => cols.length > 1)
			.map(([tokenPath]) => tokenPath)
	);

	if (ambiguous.size === 0) return [];

	const fullPaths = collectFullPaths(json);
	const errors: ValidationError[] = [];
	const seen = new Set<string>();

	for (const [collectionName, group] of Object.entries(json)) {
		if (isExcluded(collectionName)) continue;
		for (const [tokenPath, token] of flattenTokenGroup(group)) {
			const rawValues =
				typeof token.$value === 'string' || typeof token.$value === 'number'
					? [token.$value]
					: Object.values(token.$value);
			for (const ref of extractTokenReferences(rawValues.map(String).join(' '))) {
				const errorKey = `${collectionName}.${tokenPath}::${ref}`;
				if (!ambiguous.has(ref) || fullPaths.has(ref) || seen.has(errorKey)) continue;
				seen.add(errorKey);
				const matchingCollections = collectionsMap.get(ref)!;
				errors.push({
					collection: collectionName,
					token: tokenPath,
					errorType: 'collision',
					message: `${ref} exists in several collections: ${matchingCollections.join(', ')}. Add the collection, for example {${matchingCollections[0]}.${ref}}.`,
					culprit: `{${ref}}`
				});
			}
		}
	}

	return errors;
}

/**
 * Extract all token reference paths from a value string, e.g. {primary} and {foundation.primary}
 */
export function extractTokenReferences(value: string): string[] {
	return [...value.matchAll(/\{([^}]+)\}/g)].map(m => m[1]);
}

/**
 * Count total tokens across all collections
 */
export function countTokens(json: TokenJSON): number {
	let count = 0;
	for (const group of Object.values(json)) {
		count += flattenTokenGroup(group).size;
	}
	return count;
}
