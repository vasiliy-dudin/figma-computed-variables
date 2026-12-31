import { hexToRgba, resolveToConcreteValue } from './resolver';
import { createTokenMap, flattenTokenGroup } from './tokenUtils';
import type { RGBA, Token, TokenJSON, TokenMap } from './types';

export type ComputedResult =
	| { kind: 'value'; value: string | number | RGBA }
	/** One value for every mode, whose result is not the same in all of them. */
	| { kind: 'varies' }
	| { kind: 'none' };

export interface ComputedValue {
	collection: string;
	token: string;
	/** Set when the token has a value for each mode. */
	mode?: string;
	written: string | number;
	result: ComputedResult;
}

const NO_MODE = '';

/** Computes what every value in the JSON comes to, without Figma. */
export function computeValues(json: TokenJSON): ComputedValue[] {
	const tokenMap = createTokenMap(json);
	const collections = Object.entries(json).map(([collection, group]) => ({ collection, tokens: flattenTokenGroup(group) }));
	const allModes = collections.flatMap(({ tokens }) => modeNamesOf(tokens));

	return collections.flatMap(({ collection, tokens }) => {
		const ownModes = modeNamesOf(tokens);
		const shorthandModes = [ownModes, allModes, [NO_MODE]].find(modes => modes.length > 0) ?? [NO_MODE];
		return [...tokens].flatMap(([token, { $type, $value }]): ComputedValue[] => {
			const compute = (modes: string[]) => computeInModes(`${collection}.${token}`, $type, modes, tokenMap);
			if (typeof $value !== 'object') {
				return [{ collection, token, written: $value, result: compute(shorthandModes) }];
			}
			return Object.entries($value).map(([mode, written]) => ({ collection, token, mode, written, result: compute([mode]) }));
		});
	});
}

function modeNamesOf(tokens: Map<string, Token>): string[] {
	const names = [...tokens.values()].flatMap(({ $value }) => (typeof $value === 'object' ? Object.keys($value) : []));
	return [...new Set(names)];
}

function computeInModes(path: string, type: Token['$type'], modes: string[], tokenMap: TokenMap): ComputedResult {
	const values = modes.flatMap(mode => {
		try {
			const { value } = resolveToConcreteValue(path, mode, tokenMap, new Set());
			return [type === 'color' && typeof value !== 'object' ? hexToRgba(String(value)) : value];
		} catch {
			// The validator reports why; here it only means that there is no value to show.
			return [];
		}
	});
	if (values.length === 0) return { kind: 'none' };

	const isSame = new Set(values.map(value => JSON.stringify(value))).size === 1;
	return isSame ? { kind: 'value', value: values[0] } : { kind: 'varies' };
}
