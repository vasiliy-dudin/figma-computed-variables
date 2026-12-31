import { describe, expect, it } from 'vitest';
import type { ValidationError } from '@core/types';
import { createJsonSyntaxError, findPositions, locateError } from '../editor/tokenPositions';

const JSON_TEXT = JSON.stringify({
	semantic: {
		color: {
			$self: { $type: 'color', $value: '#111111' },
			background: { $type: 'color', $value: { light: '{color.surface}', dark: '{color.surfce}' } },
		},
	},
}, null, 2);

function textFor(error: Partial<ValidationError>, jsonText = JSON_TEXT): string | null {
	const range = locateError(
		{ collection: 'semantic', token: '', errorType: 'reference', message: '', ...error },
		findPositions(jsonText),
		jsonText
	);
	return range && jsonText.slice(range.from, range.to);
}

describe('findPositions', () => {
	it('reads the same text once, and a changed text again', () => {
		const first = findPositions('{"a": 1}');
		expect(findPositions('{"a": 1}')).toBe(first);
		expect([...findPositions('{"b": 1}').paths.keys()]).toEqual(['b']);
		expect([...findPositions('{"a": 1}').paths.keys()]).toEqual(['a']);
	});
});

describe('locateError', () => {
	it('points at the value of the mode the error names', () => {
		expect(textFor({ token: 'color.background', mode: 'dark' })).toBe('"{color.surfce}"');
	});

	it('points at the wrong part of the value', () => {
		expect(textFor({ token: 'color.background', mode: 'dark', culprit: '{color.surfce}' })).toBe('{color.surfce}');
	});

	it('points at the key when the value holds several modes and none is named', () => {
		expect(textFor({ token: 'color.background' })).toBe('"$value"');
	});

	it('finds a token written as $self', () => {
		expect(textFor({ token: 'color' })).toBe('"#111111"');
	});

	it('finds a collection when the error names no token', () => {
		expect(textFor({})).toBe('"semantic"');
	});

	it('returns null for an error that is not about the text', () => {
		expect(textFor({ collection: 'figma' })).toBeNull();
	});

	it('points at a JSON syntax error on its line', () => {
		const broken = '{\n  "a": 1\n  "b": 2\n}';
		const range = locateError(createJsonSyntaxError(''), findPositions(broken), broken);
		expect(range && broken.slice(0, range.from).split('\n')).toHaveLength(3);
	});
});
