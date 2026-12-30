import { TokenJSON, Token, ValidationError, VariableScopeValue } from '@core/types';
import { ALL_SCOPE_ALIAS, FIGMA_ALL_SCOPES, TYPE_MAP } from '@core/constants';
import { flattenTokenGroup, isExcluded } from '@core/tokenUtils';
import { fromPlainJson } from '@core/orderedJson';
import { readWrittenOrder, sortByWrittenOrder } from '@core/writtenOrder';
import type { CollectionOrder, TokenJSONOrder } from '@core/writtenOrder';
import type { VariableIndex } from '@plugin/variableIndex';

// The mode a collection gets when its tokens name none.
const DEFAULT_MODE_NAME = 'Mode 1';

// For a collection the written order does not mention: its tokens keep the json's order.
const EMPTY_COLLECTION_ORDER: CollectionOrder = { tokenPaths: [], modeNames: [] };

/** A variable that exists in Figma and is ready to receive its token's values. */
export interface PreparedVariable {
	collectionName: string;
	collection: VariableCollection;
	tokenPath: string;
	token: Token;
	variable: Variable;
	figmaType: VariableResolvedDataType;
}

interface CollectionEntry {
	collection: VariableCollection;
	isNew: boolean;
}

/**
 * First pass of Apply: creates every collection, mode and variable the JSON needs and sets
 * their descriptions and scopes, without writing any values. Doing this before any value is
 * written means a reference to a collection defined later in the JSON resolves on the first
 * Apply. Problems are appended to `errors`; the tokens they affect are left out.
 * Collections, variables and modes are created in `writtenOrder`, the order of the editor
 * text; `json` alone lists integer-like names first. Without it, `json`'s own order is used.
 */
export function prepareVariables(
	json: TokenJSON,
	collections: VariableCollection[],
	index: VariableIndex,
	errors: ValidationError[],
	writtenOrder: TokenJSONOrder = readWrittenOrder(fromPlainJson(json))
): PreparedVariable[] {
	const prepared: PreparedVariable[] = [];
	const orderedCollections = sortByWrittenOrder(Object.entries(json), ([name]) => name, [...writtenOrder.keys()]);

	for (const [collectionName, tokens] of orderedCollections) {
		if (isExcluded(collectionName)) continue;
		const { collection, isNew } = findOrCreateCollection(collectionName, collections, index);
		const order = writtenOrder.get(collectionName) ?? EMPTY_COLLECTION_ORDER;
		const flatTokens = flattenTokenGroup(tokens);
		const modeNames = sortByWrittenOrder(collectModeNames(flatTokens), name => name, order.modeNames);
		if (isNew) nameFirstMode(collection, modeNames);
		addMissingModes(collection, modeNames, errors);

		const orderedTokens = sortByWrittenOrder([...flatTokens], ([path]) => path, order.tokenPaths);

		for (const [tokenPath, token] of orderedTokens) {
			if (tokenPath.split('.').some(isExcluded)) continue;
			const entry = prepareVariable(collectionName, collection, tokenPath, token, index, errors);
			if (entry) prepared.push(entry);
		}
	}

	return prepared;
}

function findOrCreateCollection(name: string, collections: VariableCollection[], index: VariableIndex): CollectionEntry {
	const existing = collections.find(c => c.name === name);
	if (existing) return { collection: existing, isNew: false };

	const created = figma.variables.createVariableCollection(name);
	index.addCollection(created);
	return { collection: created, isNew: true };
}

function collectModeNames(flatTokens: Map<string, Token>): string[] {
	const modes = new Set<string>();
	for (const token of flatTokens.values()) {
		if (typeof token.$value !== 'string' && typeof token.$value !== 'number') {
			for (const mode of Object.keys(token.$value)) {
				modes.add(mode);
			}
		}
	}

	return [...modes];
}

/**
 * Figma creates a collection with one mode of its own. It becomes the first mode of the JSON:
 * left as it is, it would stay the default mode with no values, and use up a mode of the plan.
 */
function nameFirstMode(collection: VariableCollection, modeNames: string[]): void {
	const [firstMode] = collection.modes;
	const [firstName] = modeNames;
	if (firstMode && firstName !== undefined && firstMode.name !== firstName) {
		collection.renameMode(firstMode.modeId, firstName);
	}
}

/** Adds the modes the collection lacks. A refused one, e.g. over the plan's limit, is reported and the rest of Apply goes on. */
function addMissingModes(collection: VariableCollection, modeNames: string[], errors: ValidationError[]): void {
	const existingModes = collection.modes.map(m => m.name);
	const wantedModes = modeNames.length === 0 && existingModes.length === 0 ? [DEFAULT_MODE_NAME] : modeNames;

	for (const modeName of wantedModes) {
		if (existingModes.includes(modeName)) continue;
		try {
			collection.addMode(modeName);
		} catch (err) {
			errors.push({
				collection: collection.name,
				token: '',
				mode: modeName,
				errorType: 'schema',
				message: `Figma could not add this mode, so its values were not written: ${err instanceof Error ? err.message : String(err)}`,
			});
		}
	}
}

function prepareVariable(
	collectionName: string,
	collection: VariableCollection,
	tokenPath: string,
	token: Token,
	index: VariableIndex,
	errors: ValidationError[]
): PreparedVariable | null {
	const figmaType = TYPE_MAP[token.$type];
	if (!figmaType) {
		errors.push({ collection: collectionName, token: tokenPath, errorType: 'schema', message: `Unknown token type: "${token.$type}"` });
		return null;
	}

	try {
		const variable = findOrCreateVariable(collection, tokenPath, figmaType, index);
		if (variable.resolvedType !== figmaType) {
			throw new Error(`This variable already exists in Figma with the type ${variable.resolvedType}, but the token's $type is "${token.$type}". Figma cannot change a variable's type: correct $type, or rename or delete the variable.`);
		}
		applyMetadata(variable, token);
		return { collectionName, collection, tokenPath, token, variable, figmaType };
	} catch (err) {
		errors.push({ collection: collectionName, token: tokenPath, errorType: 'schema', message: err instanceof Error ? err.message : String(err) });
		return null;
	}
}

function findOrCreateVariable(
	collection: VariableCollection,
	tokenPath: string,
	figmaType: VariableResolvedDataType,
	index: VariableIndex
): Variable {
	// Figma uses '/' for variable groups; dot-path maps to slash-path
	const figmaName = tokenPath.replace(/\./g, '/');
	const existing = index.findInCollection(collection, figmaName);
	if (existing) return existing;

	const created = figma.variables.createVariable(figmaName, collection, figmaType);
	index.add(collection, created);
	return created;
}

function applyMetadata(variable: Variable, token: Token): void {
	if (token.$description !== undefined) {
		variable.description = token.$description;
	}
	if (token.$scope !== undefined) {
		const scopes = Array.isArray(token.$scope) ? token.$scope : [token.$scope];
		variable.scopes = scopes.map(toFigmaScope);
	}
}

/** Figma name of a JSON scope: the ALL alias becomes ALL_SCOPES, every other scope passes through. */
function toFigmaScope(scope: VariableScopeValue): VariableScope {
	// COLOR_OPACITY is ahead of the typings, so the JSON scope list is wider than VariableScope.
	return (scope === ALL_SCOPE_ALIAS ? FIGMA_ALL_SCOPES : scope) as VariableScope;
}
