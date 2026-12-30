import { describe, expect, it } from 'vitest';
import type { TokenJSON } from '../types';
import { createTokenMap } from '../tokenUtils';

const num = (value: number) => ({ $type: 'number', $value: value }) as const;

describe('createTokenMap — excluded collections', () => {
	it.each<[string, TokenJSON]>([
		['after', { foundation: { x: num(1) }, _draft: { x: num(99) } }],
		['before', { _draft: { x: num(99) }, foundation: { x: num(1) } }],
	])('gives a bare path to the applied collection when the excluded one comes %s it', (_name, json) => {
		const tokenMap = createTokenMap(json);
		expect(tokenMap.get('x')?.$value).toBe(1);
		expect(tokenMap.get('_draft.x')?.$value).toBe(99);
	});

	it('still resolves a bare path that only an excluded collection has', () => {
		expect(createTokenMap({ _draft: { x: num(99) } }).get('x')?.$value).toBe(99);
	});
});
