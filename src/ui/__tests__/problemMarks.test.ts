import { describe, expect, it } from 'vitest';
import { repairFor } from '../editor/problemMarks';
import { findPositions, locateError } from '../editor/tokenPositions';
import { validateText } from '../validateText';

function repairedText(jsonText: string): string | null {
	const [error] = validateText(jsonText).errors;
	const range = locateError(error, findPositions(jsonText), jsonText);
	const repair = range && repairFor(error, range, jsonText);
	return range && repair && jsonText.slice(0, range.from) + repair.text + jsonText.slice(range.to);
}

function textWith(name: string, reference: string): string {
	return `{"base": {"${name}": {"$type": "number", "$value": 8}, "big": {"$type": "number", "$value": "{${reference}} * 2"}}}`;
}

describe('repairFor', () => {
	it('replaces only the misspelled reference', () => {
		expect(repairedText(textWith('spacing', 'spcing'))).toBe(textWith('spacing', 'spacing'));
	});

	it('keeps the JSON valid when a name has quotes', () => {
		const name = 'size \\"big\\" one';
		expect(repairedText(textWith(name, 'size \\"bg\\" one'))).toBe(textWith(name, name));
	});

	it('offers nothing when the wrong part is written another way in the text', () => {
		const jsonText = textWith('spacing', 'sp\\u0063ing');
		expect(validateText(jsonText).errors[0].replacement).toBe('{spacing}');
		expect(repairedText(jsonText)).toBeNull();
	});
});
