type FigmaVariableType = 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';

// Figma's scope for the opacity variables of composed colours (Plugin API update 139).
// A plain number in a token with this scope is a percentage (60 = 60 %), not a fraction.
// Not in @figma/plugin-typings 1.138.0, so it is spelled out here and shared by the
// validator's scope list, the resolver's amount scale and Import.
export const COLOR_OPACITY_SCOPE = 'COLOR_OPACITY';

// Short JSON spelling of Figma's ALL_SCOPES. Apply writes it as ALL_SCOPES; the long form stays
// accepted so older JSON keeps validating.
export const ALL_SCOPE_ALIAS = 'ALL';
export const FIGMA_ALL_SCOPES = 'ALL_SCOPES';

// Token JSON keys, for code that walks the JSON without the TokenGroup type: the ordered trees.
// $self holds a group's own token; a node with $type is a token, not a group.
export const TOKEN_SELF_KEY = '$self';
export const TOKEN_TYPE_KEY = '$type';
export const TOKEN_VALUE_KEY = '$value';

// Type mapping: Token type → Figma Variable type
// Extensible for future token types
export const TYPE_MAP: Record<string, FigmaVariableType> = {
	'color': 'COLOR',
	'number': 'FLOAT',
	'string': 'STRING',
	// Future types (ready to uncomment/extend):
	// 'dimension': 'FLOAT',
	// 'fontFamily': 'STRING',
	// 'fontSize': 'FLOAT',
	// 'fontWeight': 'FLOAT',
	// 'lineHeight': 'FLOAT',
};

// Reverse mapping: Figma type → Token type. Types missing here (BOOLEAN, EASING, TIMING) have
// no token type that Apply could write back, so Import skips their variables.
export const FIGMA_TYPE_MAP: Partial<Record<VariableResolvedDataType, import('./types').TokenType>> = {
	'COLOR': 'color',
	'FLOAT': 'number',
	'STRING': 'string',
};

// Regex patterns for expression parsing
export const PATTERNS = {
	bareAlias: /^\{([^}]+)\}$/,
	alphaFunction: /^alpha\(\{([^}]+)\},\s*(\d*\.?\d+)%\)$/,
	alphaFunctionRef: /^alpha\(\{([^}]+)\},\s*\{([^}]+)\}\)$/,
	colorPercentFunction: /^(darken|lighten|saturate|desaturate)\(\{([^}]+)\},\s*(\d*\.?\d+)%\)$/,
	colorPercentFunctionRef: /^(darken|lighten|saturate|desaturate)\(\{([^}]+)\},\s*\{([^}]+)\}\)$/,
	hueShiftFunction: /^hueShift\(\{([^}]+)\},\s*([-+]?\d*\.?\d+)deg\)$/,
	hueShiftFunctionRef: /^hueShift\(\{([^}]+)\},\s*\{([^}]+)\}\)$/,
	// Any second argument; tried after the literal and reference forms above.
	colorFunctionExpression: /^(alpha|darken|lighten|saturate|desaturate|hueShift)\(\{([^}]+)\},\s*(.+?)\s*\)$/,
	// One number with an optional sign and any suffix: never an expression, so a wrong or missing
	// unit (alpha({x}, 50)) stays a syntax error instead of being computed.
	singleAmountTerm: /^[-+]?\d*\.?\d+[A-Za-z%]*$/,
	alphaFunctionPrefix: /^alpha\(/,
	colorFunctionPrefix: /^(darken|lighten|saturate|desaturate|hueShift)\(/,
	tokenReference: /\{([^}]+)\}/g,
	signedUnitNumber: /^[-+]?\d*\.?\d+(?:%|deg)$/,
	oklchColor: /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)$/,
};

