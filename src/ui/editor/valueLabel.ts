import { rgbaToHex } from '@core/resolver';
import type { ComputedValue } from '@core/computedValues';
import type { RGBA } from '@core/types';

const MAX_DECIMALS = 4;
const PERCENT_SCALE = 100;

export interface ValueLabel {
	text: string;
	color?: RGBA;
	isMissing?: boolean;
}

/** Returns what to show beside a value, or null when the text already says it. */
export function labelFor({ written, result }: ComputedValue): ValueLabel | null {
	if (result.kind === 'none') return { text: 'No value', isMissing: true };
	if (result.kind === 'varies') return { text: 'Differs by mode' };

	const { value } = result;
	const text = formatValue(value);
	const isWritten = text.toLowerCase() === String(written).trim().toLowerCase();
	if (typeof value === 'object') return { text: isWritten ? '' : text, color: value };
	return isWritten ? null : { text };
}

function formatValue(value: string | number | RGBA): string {
	if (typeof value === 'number') return String(Number(value.toFixed(MAX_DECIMALS)));
	if (typeof value === 'string') return value;

	const hex = rgbaToHex({ ...value, a: 1 }).toUpperCase();
	return value.a === 1 ? hex : `${hex} ${Math.round(value.a * PERCENT_SCALE)}%`;
}

/** Creates the small square that shows a colour, over a checkerboard when it is translucent. */
export function createSwatch(color: RGBA): HTMLElement {
	const swatch = document.createElement('span');
	swatch.className = 'cm-swatch';
	swatch.style.setProperty('--swatch-color', rgbaToHex(color));
	return swatch;
}
