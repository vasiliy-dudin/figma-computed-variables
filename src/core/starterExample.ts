import type { Token, TokenJSON, TokenValue } from './types';

export interface ExampleOptions {
	modeCount: '1' | '2';
	includeDescription: boolean;
	includeScope: boolean;
}

/** Returns the first example a new user sees: small enough to read in the window without much scrolling. */
export function createStarterExample({ modeCount, includeDescription, includeScope }: ExampleOptions): TokenJSON {
	function value<V extends string | number>(mode1: V, mode2: V): TokenValue {
		return modeCount === '2' ? { 'Mode 1': mode1, 'Mode 2': mode2 } : mode1;
	}

	function optionalFields(description: string, scope: Token['$scope']): Pick<Token, '$description' | '$scope'> {
		return {
			...(includeDescription ? { $description: description } : {}),
			...(includeScope ? { $scope: scope } : {}),
		};
	}

	return {
		theme: {
			color: {
				primary: { $type: 'color', $value: value('#0066FF', '#3388FF'), ...optionalFields('Main brand color', 'ALL_FILLS') },
				primaryHover: {
					$type: 'color',
					$value: value('lighten({color.primary}, 12%)', 'lighten({color.primary}, 8%)'),
					...optionalFields('Main brand color under the pointer', 'ALL_FILLS'),
				},
				success: {
					$type: 'color',
					$value: value('oklch(0.6 0.15 150)', 'oklch(0.75 0.15 150)'),
					...optionalFields('Something went well', 'ALL_FILLS'),
				},
			},
			spacing: {
				base: { $type: 'number', $value: value(8, 12), ...optionalFields('Every other space is counted from it', 'GAP') },
				large: { $type: 'number', $value: value('{spacing.base} * 2', '{spacing.base} * 2'), ...optionalFields('Space between groups', 'GAP') },
			},
		},
	};
}
