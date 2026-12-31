import type { TokenJSON } from './types';

/** The first example a new user sees: small enough to read in the window without scrolling. */
export const STARTER_EXAMPLE: TokenJSON = {
	theme: {
		color: {
			primary: { $type: 'color', $value: '#0066FF' },
			primaryHover: { $type: 'color', $value: 'lighten({color.primary}, 12%)' },
		},
		spacing: {
			base: { $type: 'number', $value: 8 },
			large: { $type: 'number', $value: '{spacing.base} * 2' },
		},
	},
};
