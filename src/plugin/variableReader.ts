import { TokenJSON, Token, TokenType, ModeValues } from '@core/types';
import { condenseModeValues } from '@core/tokenUtils';
import { nestifyFlatPathsOrdered, OrderedCollection, toTokenJSON } from '@core/orderedTokenTree';
import { FIGMA_TYPE_MAP, COLOR_OPACITY_SCOPE, FIGMA_ALL_SCOPES } from '@core/constants';
import { rgbaToHex } from '@core/resolver';
import { readComposedColor, isVariableAlias, ComposedColorParts, ComposedOpacity } from '@plugin/composeColor';
import { findComposedRoot, ImportContext } from '@plugin/composedRoot';
import { buildImportPaths, toDotPath, toReferencePath, unresolvedPath } from '@plugin/importPaths';
import type { ImportPaths } from '@plugin/importPaths';

// Figma stores composed-colour opacity as a percentage; RGBA alpha is a 0-1 fraction.
const PERCENT_SCALE = 100;

/**
 * Import all Figma Variables and convert to TokenJSON format
 */
export async function importVariablesToJSON(): Promise<TokenJSON> {
	return toTokenJSON((await readVariableCollections()).collections);
}

export interface ImportedVariables {
	// Each collection's token tree and mode names, keyed by collection name, in Figma's order.
	collections: Map<string, OrderedCollection>;
	// Variables left out because no token type can hold them; Apply leaves them untouched.
	skippedVariables: number;
}

/**
 * Read all Figma Variables; returns their token trees in Figma's order and how many were
 * skipped. Serialize the trees with stringifyCollections to keep that order.
 */
export async function readVariableCollections(): Promise<ImportedVariables> {
	const collections = await figma.variables.getLocalVariableCollectionsAsync();
	const variablesByCollection = new Map<string, Variable[]>();
	for (const collection of collections) {
		const variables = await Promise.all(collection.variableIds.map(id => figma.variables.getVariableByIdAsync(id)));
		variablesByCollection.set(collection.id, variables.filter((v): v is Variable => v !== null));
	}

	const allVariables = [...variablesByCollection.values()].flat();
	const byId = new Map(allVariables.map(v => [v.id, v]));
	const paths = buildImportPaths(collections, allVariables);
	const percentVariableIds = findPercentVariables(allVariables, byId);
	const result = new Map<string, OrderedCollection>();
	let skippedVariables = 0;
	for (const collection of collections) {
		const flatTokens = new Map<string, Token>();
		for (const variable of variablesByCollection.get(collection.id) ?? []) {
			const tokenType = FIGMA_TYPE_MAP[variable.resolvedType];
			if (!tokenType) {
				skippedVariables++;
				continue;
			}
			flatTokens.set(toDotPath(variable), await toToken(variable, tokenType, collection, percentVariableIds.has(variable.id), byId, paths));
		}
		result.set(collection.name, { tokens: nestifyFlatPathsOrdered(flatTokens), modeNames: collection.modes.map(mode => mode.name) });
	}
	return { collections: result, skippedVariables };
}

async function toToken(
	variable: Variable,
	tokenType: TokenType,
	collection: VariableCollection,
	asPercent: boolean,
	byId: Map<string, Variable>,
	paths: ImportPaths
): Promise<Token> {
	const modes: ModeValues = {};
	for (const mode of collection.modes) {
		const context: ImportContext = { byId, collectionId: collection.id, modeId: mode.modeId, paths };
		modes[mode.name] = await formatValue(variable.valuesByMode[mode.modeId], variable.resolvedType, asPercent, context);
	}

	const token: Token = {
		$type: tokenType,
		$value: condenseModeValues(modes),
	};

	if (variable.description) {
		token.$description = variable.description;
	}
	// Omit $scope when the default ALL_SCOPES is set — keeps JSON clean.
	// An empty list means "hidden from every picker" and must survive as [], or it would read as ALL_SCOPES.
	// Guard against undefined scopes on variables created before scopes API
	const scopes: VariableScope[] | undefined = variable.scopes;
	if (scopes !== undefined && !scopes.includes(FIGMA_ALL_SCOPES)) {
		token.$scope = scopes.length === 1 ? scopes[0] : [...scopes];
	}
	return token;
}

/**
 * Number variables whose value must import as a percentage string ("60%") rather than a bare
 * number. Figma stores a composed colour's opacity variable as a percentage, but does not
 * require the COLOR_OPACITY scope, and without it the plugin would read a bare 60 as a fraction
 * (6000 %). "60%" reads the same either way and is written back to Figma as 60.
 * Follows alias chains between number variables to the variable that holds the number;
 * a variable with the scope is left as it is, since the scope already says how to read it.
 */
function findPercentVariables(variables: Variable[], byId: Map<string, Variable>): Set<string> {
	const marked = new Set<string>();
	for (const variable of variables) {
		if (variable.resolvedType !== 'COLOR') continue;
		for (const value of Object.values(variable.valuesByMode)) {
			const opacity = readComposedColor(value)?.opacity;
			if (opacity?.kind === 'alias') markPercentChain(opacity.id, byId, marked, new Set());
		}
	}
	return marked;
}

function markPercentChain(id: string, byId: Map<string, Variable>, marked: Set<string>, visited: Set<string>): void {
	const variable = byId.get(id);
	if (!variable || visited.has(id) || variable.resolvedType !== 'FLOAT') return;
	visited.add(id);
	// The scope is not in the typings' VariableScope union yet, hence the widening to string[].
	if ((variable.scopes as string[] | undefined)?.includes(COLOR_OPACITY_SCOPE)) return;

	for (const value of Object.values(variable.valuesByMode)) {
		if (typeof value === 'number') {
			marked.add(id);
		} else if (isVariableAlias(value)) {
			markPercentChain(value.id, byId, marked, visited);
		}
	}
}

/**
 * Format a Figma variable value to token format. `asPercent` writes a number as "60%"; see
 * findPercentVariables.
 */
async function formatValue(value: VariableValue, type: VariableResolvedDataType, asPercent: boolean, context: ImportContext): Promise<string | number> {
	const composed = readComposedColor(value);
	if (composed) {
		return formatComposedColor(composed, context);
	}

	if (value !== null && typeof value === 'object' && 'type' in value && value.type === 'VARIABLE_ALIAS') {
		const target = await figma.variables.getVariableByIdAsync(value.id);
		return `{${target ? toReferencePath(target, context.paths) : unresolvedPath(value.id)}}`;
	}

	switch (type) {
		case 'COLOR':
			if (value !== null && typeof value === 'object' && 'r' in value) {
				return rgbaToHex(value as RGBA);
			}
			return '#000000';
			
		case 'FLOAT': {
			if (typeof value !== 'number' || !isFinite(value)) return 0;
			const number = parseFloat(value.toFixed(4));
			return asPercent ? `${number}%` : number;
		}
			
		case 'STRING':
			return typeof value === 'string' ? value : '';

		default:
			return String(value);
	}
}

/**
 * Format a composed colour (a colour variable value combining a colour with its own opacity)
 * as the plugin's alpha() syntax: `alpha({token}, 50%)` for a literal percentage, or
 * `alpha({token}, {opacityToken})` when the opacity is itself a variable, so that link survives.
 *
 * Paths are written like those of plain aliases above: with the collection only when the bare
 * path would be ambiguous. See toReferencePath.
 */
async function formatComposedColor(parts: ComposedColorParts, context: ImportContext): Promise<string> {
	if (parts.color.kind === 'rgb') {
		return formatLiteralColorWithOpacity(parts.color.value, parts.opacity);
	}

	// Reference what really provides the colour: Figma replaces a base's alpha, so a chain of
	// composed colours paints its root's colour at this value's opacity. See findComposedRoot.
	const colorPath = await referencePath(findComposedRoot(parts.color.id, context), context.paths);
	const amount = parts.opacity.kind === 'percent'
		? `${parts.opacity.value}%`
		: `{${await referencePath(parts.opacity.id, context.paths)}}`;

	return `alpha({${colorPath}}, ${amount})`;
}

/** Dot-path of a referenced variable, or a placeholder the validator will flag if it is missing. */
async function referencePath(variableId: string, paths: ImportPaths): Promise<string> {
	const variable = await figma.variables.getVariableByIdAsync(variableId);
	return variable ? toReferencePath(variable, paths) : unresolvedPath(variableId);
}

/**
 * A literal colour with an opacity cannot be written in alpha() syntax, which requires the
 * colour to be a token reference. It is imported as the flat colour it currently shows, so the
 * link to the opacity variable is lost. The opacity variable's value is taken from its own
 * collection's default mode; if that is not a plain number, the colour is imported opaque.
 */
async function formatLiteralColorWithOpacity(color: RGB, opacity: ComposedOpacity): Promise<string> {
	const percent = opacity.kind === 'percent' ? opacity.value : await readDefaultModePercent(opacity.id);
	const alpha = percent === null ? 1 : Math.min(1, Math.max(0, percent / PERCENT_SCALE));
	return rgbaToHex({ r: color.r, g: color.g, b: color.b, a: alpha });
}

async function readDefaultModePercent(variableId: string): Promise<number | null> {
	const variable = await figma.variables.getVariableByIdAsync(variableId);
	if (!variable) return null;

	const collection = await figma.variables.getVariableCollectionByIdAsync(variable.variableCollectionId);
	const value = collection ? variable.valuesByMode[collection.defaultModeId] : undefined;
	return typeof value === 'number' ? value : null;
}
