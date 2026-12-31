import { describe, expect, it } from 'vitest';
import { labelFor } from '../editor/valueLabel';
import type { ComputedResult } from '@core/computedValues';

const BLUE = { r: 0, g: 0, b: 1, a: 1 };

function label(written: string | number, result: ComputedResult) {
	return labelFor({ collection: 'base', token: 'token', written, result });
}

describe('labelFor', () => {
	it('shows a computed number without float noise', () => {
		expect(label('{gap} * 0.1', { kind: 'value', value: 0.1 + 0.2 })).toEqual({ text: '0.3' });
	});

	it('shows nothing beside a plain value', () => {
		expect(label(8, { kind: 'value', value: 8 })).toBeNull();
	});

	it('shows only the square beside a hex colour', () => {
		expect(label('#0000ff', { kind: 'value', value: BLUE })).toEqual({ text: '', color: BLUE });
	});

	it('shows the opacity of a translucent colour', () => {
		const faded = { ...BLUE, a: 0.18 };
		expect(label('alpha({blue}, 18%)', { kind: 'value', value: faded })).toEqual({ text: '#0000FF 18%', color: faded });
	});

	it('marks a value that cannot be computed', () => {
		expect(label('{missing}', { kind: 'none' })).toEqual({ text: 'No value', isMissing: true });
	});
});
