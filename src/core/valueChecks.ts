import { arithmeticSyntaxError } from './arithmetic';
import { PATTERNS } from './constants';
import { parseExpression } from './parser';
import { hexToRgba } from './resolver';
import { flattenTokenGroup, isExcluded } from './tokenUtils';
import type { Token, TokenJSON, TokenType, ValidationError } from './types';

/**
 * Check colour and number values and math syntax; returns an error for each value that Apply
 * could never write. Excluded tokens are skipped: Apply does not write them.
 */
export function validateValues(json: TokenJSON): ValidationError[] {
	const errors: ValidationError[] = [];
	for (const [collection, group] of Object.entries(json)) {
		if (isExcluded(collection)) continue;
		for (const [tokenPath, token] of flattenTokenGroup(group)) {
			if (tokenPath.split('.').some(isExcluded)) continue;
			for (const [mode, value] of valuesByMode(token)) {
				const message = describeProblem(value, token.$type);
				if (message) errors.push({ collection, token: tokenPath, mode, errorType: 'syntax', message });
			}
		}
	}
	return errors;
}

function valuesByMode(token: Token): Array<[string | undefined, string | number]> {
	return typeof token.$value === 'object' ? Object.entries(token.$value) : [[undefined, token.$value]];
}

function describeProblem(value: string | number, type: TokenType): string | null {
	// Colour functions have their own syntax check in the validator, and parsing a wrong one throws.
	const trimmed = String(value).trim();
	if (PATTERNS.alphaFunctionPrefix.test(trimmed) || PATTERNS.colorFunctionPrefix.test(trimmed)) return null;

	const expression = parseExpression(value, type);
	if (expression.type === 'math') {
		const syntaxError = arithmeticSyntaxError(expression.expression);
		return syntaxError && `Math expression "${expression.expression}" is invalid: ${syntaxError}`;
	}
	if (expression.type !== 'literal') return null;

	if (type === 'color') return describeColorProblem(String(expression.value));
	if (type === 'number' && !Number.isFinite(parseFloat(String(expression.value)))) return `"${value}" is not a number.`;
	return null;
}

function describeColorProblem(color: string): string | null {
	try {
		hexToRgba(color);
		return null;
	} catch (err) {
		return err instanceof Error ? err.message : String(err);
	}
}
