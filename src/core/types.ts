import { z } from 'zod';
import { ALL_SCOPE_ALIAS, COLOR_OPACITY_SCOPE, FIGMA_ALL_SCOPES } from './constants';

// Token Types - extensible for future types
export const TokenTypeSchema = z.enum([
	'color',
	'number',
	'string',
	// Future types (ready to add):
	// 'dimension',
	// 'fontFamily',
	// 'fontSize',
	// 'fontWeight',
	// 'lineHeight',
]);

export type TokenType = z.infer<typeof TokenTypeSchema>;

// Mode values - supports multiple modes per token
export const ModeValuesSchema = z.record(z.string(), z.union([
	z.string(),
	z.number(),
]));

export type ModeValues = z.infer<typeof ModeValuesSchema>;

// Token value — either a shorthand scalar (applies to all modes) or a per-mode record
// Single-mode imports must collapse to the scalar form to keep JSON concise. [Explicit]
export const TokenValueSchema = z.union([
	z.string(),
	z.number(),
	ModeValuesSchema,
]);

export type TokenValue = z.infer<typeof TokenValueSchema>;

// All valid Figma VariableScope values — keep in sync with @figma/plugin-typings.
// COLOR_OPACITY comes from Plugin API update 139 and is ahead of the typings (1.138.0 lacks it);
// without it, importing a file that uses the scope would fail validation.
// ALL_SCOPE_ALIAS is JSON-only shorthand for ALL_SCOPES; Apply translates it before writing.
const VARIABLE_SCOPE_VALUES = [
	ALL_SCOPE_ALIAS, FIGMA_ALL_SCOPES, 'TEXT_CONTENT', 'CORNER_RADIUS', 'WIDTH_HEIGHT', 'GAP',
	'ALL_FILLS', 'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR',
	'STROKE_FLOAT', 'EFFECT_FLOAT', 'EFFECT_COLOR', 'OPACITY', COLOR_OPACITY_SCOPE,
	'FONT_FAMILY', 'FONT_STYLE', 'FONT_WEIGHT', 'FONT_SIZE',
	'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT',
] as const;

export const VariableScopeSchema = z.enum(VARIABLE_SCOPE_VALUES);
export type VariableScopeValue = z.infer<typeof VariableScopeSchema>;

// Token schema
export const TokenSchema = z.object({
	$type: TokenTypeSchema,
	$value: TokenValueSchema,
	$description: z.string().optional(),
	$scope: z.union([VariableScopeSchema, z.array(VariableScopeSchema)]).optional(),
});

export type Token = z.infer<typeof TokenSchema>;

// Token group schema — allows a node to hold its own token via $self while nesting children.
export type TokenGroup = {
	$self?: Token;
	[key: string]: Token | TokenGroup | undefined;
};

export const TokenGroupSchema: z.ZodType<TokenGroup> = z.lazy(() =>
	z
		.object({
			$self: TokenSchema.optional(),
		})
		.catchall(z.union([TokenSchema, TokenGroupSchema]))
);

// Full token JSON schema: top-level keys are collection names
export const TokenJSONSchema = z.record(z.string(), TokenGroupSchema);

export type TokenJSON = z.infer<typeof TokenJSONSchema>;

// Token JSON restored from storage. jsonText is the text exactly as the user left it,
// which json loses for integer-like keys ("100" is always listed before "base").
// json is null when the text is not valid token JSON: autosave stores unfinished edits too.
export interface SavedTokens {
	json: TokenJSON | null;
	jsonText: string;
}

// Supported color modifier function names
export type ColorModifyFn = 'darken' | 'lighten' | 'saturate' | 'desaturate' | 'hueShift';

// Amount argument for alpha()/colorModify() functions — a literal number (already
// in the function's native scale, e.g. raw percent), a reference to another token
// whose resolved value supplies the amount, or an arithmetic expression over both.
export type AmountValue =
	| { kind: 'literal'; amount: number }
	| { kind: 'reference'; tokenPath: string }
	| { kind: 'expression'; expression: string };

// Expression AST types
export type Expression =
	| { type: 'literal'; value: string | number }
	| { type: 'alias'; path: string }
	| { type: 'alpha'; tokenPath: string; amount: AmountValue }
	| { type: 'colorModify'; fn: ColorModifyFn; tokenPath: string; amount: AmountValue }
	| { type: 'math'; expression: string }
	| { type: 'concat'; parts: Array<string | { type: 'token'; path: string }> };

// Resolved value types
export type ResolvedValue =
	| { isAlias: false; value: string | number | RGBA }
	| { isAlias: true; targetPath: string; value?: never };

// What an alpha() expression asks for, independent of how it gets written to Figma.
// Used to recognise a Figma-native Composed Color that already expresses the same
// intent, so Apply can leave it untouched instead of flattening it.
export interface AlphaIntent {
	targetPath: string;
	// Percentage on a 0-100 scale, matching both alpha() syntax and Figma's storage. Unclamped.
	percent: number;
	// The amount token, when referencing it paints the same colour: its own Figma number equals
	// `percent`. Null means the percentage is written as a number instead.
	opacityTokenPath: string | null;
	// Whether a native composed colour paints exactly what alpha() computes. Figma replaces the
	// base's alpha while alpha() multiplies it, so only a fully opaque base qualifies.
	eligible: boolean;
}

// Figma color type
export interface RGBA {
	r: number;
	g: number;
	b: number;
	a: number;
}

// Validation error types
export interface ValidationError {
	collection: string;
	token: string;
	mode?: string;
	errorType: 'schema' | 'circular' | 'syntax' | 'reference' | 'collision';
	message: string;
	/** The wrong part of the value, exactly as written. */
	culprit?: string;
	/** What to write instead of the culprit, when there is one clear answer. */
	replacement?: string;
}

// Result type for applyToVariables
export interface ApplyResult {
	errors: ValidationError[];
	// How many mode values were left untouched because they already hold a composed colour
	// matching the token over a translucent base, which Apply cannot rewrite without changing
	// its colour. Counts mode values, not variables: a two-mode token counts twice.
	preservedComposedColors: number;
	// How many alpha() mode values were written as fixed colours because Figma refused the
	// composed colour, e.g. an app version older than Plugin API update 139. Excluded bases
	// are not counted: a fixed colour is what the user asked for there.
	rejectedComposedColors: number;
}

// Token map for quick lookups
export interface TokenMap {
	get(path: string): Token | undefined;
	has(path: string): boolean;
	/** The path with its collection, for a full or an unambiguous bare path; undefined for any other. */
	resolveFullPath(path: string): string | undefined;
	isAmbiguous(path: string): boolean;
}
