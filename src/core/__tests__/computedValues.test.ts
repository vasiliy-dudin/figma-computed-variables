import { describe, expect, it } from 'vitest';
import { computeValues } from '../computedValues';
import type { ComputedResult } from '../computedValues';
import type { TokenJSON } from '../types';

function resultsOf(json: TokenJSON): Record<string, ComputedResult> {
	return Object.fromEntries(
		computeValues(json).map(({ collection, token, mode, result }) => [[collection, token, mode].filter(Boolean).join('.'), result])
	);
}

describe('computeValues', () => {
	it('computes math and colours', () => {
		const results = resultsOf({
			base: {
				gap: { $type: 'number', $value: 8 },
				double: { $type: 'number', $value: '{gap} * 2' },
				blue: { $type: 'color', $value: '#0000FF' },
				faded: { $type: 'color', $value: 'alpha({blue}, 50%)' },
			},
		});
		expect(results['base.double']).toEqual({ kind: 'value', value: 16 });
		expect(results['base.faded']).toEqual({ kind: 'value', value: { r: 0, g: 0, b: 1, a: 0.5 } });
	});

	it('computes each mode, and one value written for all modes', () => {
		const results = resultsOf({
			base: {
				gap: { $type: 'number', $value: { small: 4, large: 8 } },
				fixed: { $type: 'number', $value: 2 },
				double: { $type: 'number', $value: '{gap} * 2' },
				same: { $type: 'number', $value: '{fixed} * 2' },
			},
		});
		expect(results['base.gap.large']).toEqual({ kind: 'value', value: 8 });
		expect(results['base.double']).toEqual({ kind: 'varies' });
		expect(results['base.same']).toEqual({ kind: 'value', value: 4 });
	});

	it('has no value for a missing token or a circle', () => {
		const results = resultsOf({
			base: {
				lost: { $type: 'number', $value: '{missing} * 2' },
				a: { $type: 'number', $value: '{b}' },
				b: { $type: 'number', $value: '{a}' },
			},
		});
		expect(results).toEqual({ 'base.lost': { kind: 'none' }, 'base.a': { kind: 'none' }, 'base.b': { kind: 'none' } });
	});
});
