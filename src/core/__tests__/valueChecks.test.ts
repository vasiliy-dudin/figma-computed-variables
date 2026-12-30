import { describe, expect, it } from 'vitest';
import { createTokenMap } from '../tokenUtils';
import { resolveToken } from '../resolver';
import { validate } from '../validator';

function withSubject(type: string, value: unknown): Record<string, unknown> {
	return {
		base: {
			blue: { $type: 'color', $value: '#0066FF' },
			eight: { $type: 'number', $value: 8 },
			subject: { $type: type, $value: value },
		},
	};
}

describe('validate — values Apply could never write', () => {
	it.each([
		['color', 'notacolor', 'Invalid color: notacolor'],
		['color', '', 'Invalid color'],
		['color', 'mix({base.blue}, 50%)', 'Invalid color'],
		['number', 'abc', '"abc" is not a number'],
		['number', '', '"" is not a number'],
		['number', '{base.eight} * ', 'ends too early'],
		['number', 'foo * 2', 'Unknown name "foo"'],
	])('reports the %s %j', (type, value, message) => {
		const result = validate(withSubject(type, value));
		expect(result.errors).toHaveLength(1);
		expect(result.errors?.[0]).toMatchObject({ collection: 'base', token: 'subject', errorType: 'syntax' });
		expect(result.errors?.[0].message).toContain(message);
	});

	it('names the mode of a wrong value', () => {
		const result = validate(withSubject('color', { Light: '#fff', Dark: '#ggg' }));
		expect(result.errors?.map(e => e.mode)).toEqual(['Dark']);
	});

	it.each([
		['color', '#fff'], ['color', '#0066FF80'], ['color', 'rgba(0, 102, 255, 0.5)'], ['color', 'oklch(0.65 0.2 250 / 0.15)'],
		['color', 'red'], ['color', 'transparent'], ['color', '{base.blue}'], ['color', ' alpha({base.blue}, 50%) '],
		['number', -4], ['number', 1e21], ['number', 1e-7], ['number', '16px'], ['number', '50%'], ['number', '-30deg'],
		['number', 'Math.round({base.eight} * 1.3)'],
		['string', ''], ['string', 'a * '], ['string', ' {base.eight}px '],
	])('accepts the %s %j', (type, value) => {
		expect(validate(withSubject(type, value)).errors).toBeUndefined();
	});

	it('ignores excluded tokens, which Apply does not write', () => {
		const wrong = { $type: 'number', $value: 'todo' };
		expect(validate({ base: { _draft: wrong, group: { _note: wrong } }, _scratch: { x: wrong } }).valid).toBe(true);
	});
});

describe('spaces around a value', () => {
	function resolved(type: string, value: string): unknown {
		const result = validate(withSubject(type, value));
		if (!result.valid) throw new Error(result.errors[0].message);
		return resolveToken('base.subject', 'Mode 1', createTokenMap(result.data));
	}

	it('do not matter in a colour', () => {
		expect(resolved('color', ' alpha({base.blue}, 50%) ')).toEqual(resolved('color', 'alpha({base.blue}, 50%)'));
		expect(resolved('color', ' {base.blue}')).toEqual(resolved('color', '{base.blue}'));
	});

	it('stay in a string', () => {
		expect(resolved('string', ' Inter ')).toEqual({ isAlias: false, value: ' Inter ' });
	});
});

describe('validate — tokens inside a token', () => {
	const COLOR = { $type: 'color', $value: '#0066FF' };

	it('reports them instead of dropping them', () => {
		const result = validate({ base: { brand: { primary: { ...COLOR, hover: COLOR, states: { active: COLOR } } } } });
		expect(result.errors).toHaveLength(1);
		expect(result.errors?.[0]).toMatchObject({ collection: 'base', token: 'brand.primary' });
		expect(result.errors?.[0].message).toContain('"hover", "states"');
	});

	it('accepts a group with $self', () => {
		expect(validate({ base: { primary: { $self: COLOR, hover: COLOR } } }).valid).toBe(true);
	});

	it('still accepts other unknown keys', () => {
		expect(validate({ base: { primary: { ...COLOR, $extensions: { tool: { id: 1 } }, comment: 'main' } } }).valid).toBe(true);
		expect(validate({ base: { primary: { ...COLOR, $extensions: { tool: { original: COLOR } } } } }).valid).toBe(true);
	});
});
