import { describe, expect, it } from 'vitest';
import { validateText } from '../validateText';

describe('validateText', () => {
	it('accepts an empty editor', () => {
		expect(validateText(' \n')).toEqual({ errors: [], json: {} });
	});

	it('reports text that is not JSON', () => {
		const { errors, json } = validateText('{"a": }');
		expect(json).toBeNull();
		expect(errors).toHaveLength(1);
		expect(errors[0].message).toMatch(/^This is not valid JSON\./);
	});
});
