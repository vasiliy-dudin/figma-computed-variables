import { PATTERNS } from './constants';
import type { ValidationError } from './types';

type Problem = Pick<ValidationError, 'message' | 'culprit' | 'replacement'>;

const HUE_SHIFT = 'hueShift';
const UNSIGNED_NUMBER = /^\d*\.?\d+$/;
const SIGNED_NUMBER = /^[-+]?\d*\.?\d+$/;
const PERCENT_SCALE = 100;

/** Explains a colour function that could not be read, and offers the missing unit when that is all it lacks. */
export function describeAmountProblem(value: string): Problem {
	const match = value.match(PATTERNS.colorFunctionExpression);
	const fn = value.slice(0, value.indexOf('('));
	const isHueShift = fn === HUE_SHIFT;
	const example = `${fn}({color.primary}, ${isHueShift ? '30deg' : '15%'})`;

	const amount = match?.[3];
	if (!amount || !PATTERNS.singleAmountTerm.test(amount)) {
		return { message: `${fn}() needs a color token and an amount, for example ${example}.` };
	}
	if (isHueShift && SIGNED_NUMBER.test(amount)) {
		return { message: `${amount} needs "deg" after it, for example ${example}.`, culprit: amount, replacement: `${amount}deg` };
	}
	if (!isHueShift && UNSIGNED_NUMBER.test(amount)) {
		return { message: `${amount} needs a % sign, for example ${example}.`, culprit: amount, replacement: toPercent(amount) };
	}
	return {
		message: `${fn}() cannot use ${amount}. Write ${isHueShift ? 'degrees' : 'a percentage from 0% to 100%'}, for example ${example}.`,
		culprit: amount,
	};
}

/** A number below 1 was most likely meant as a fraction: 0.5 is 50%. */
function toPercent(amount: string): string {
	const number = parseFloat(amount);
	return number > 0 && number < 1 ? `${Number((number * PERCENT_SCALE).toFixed(2))}%` : `${amount}%`;
}
