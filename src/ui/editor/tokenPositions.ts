import { jsonLanguage } from '@codemirror/lang-json';
import { TOKEN_SELF_KEY, TOKEN_VALUE_KEY } from '@core/constants';
import type { ValidationError } from '@core/types';

/** Stands in for the collection when the text is not JSON at all, so no token can be named. */
const JSON_SYNTAX_SOURCE = 'json';

/** Returns the error for text that cannot be read as JSON. */
export function createJsonSyntaxError(message: string): ValidationError {
	return { collection: JSON_SYNTAX_SOURCE, token: '', errorType: 'syntax', message };
}

export interface TextRange {
	from: number;
	to: number;
}

export interface JsonPositions {
	/** Dotted path, such as "semantic.color.background.$value.dark", to where it is written. */
	paths: ReadonlyMap<string, TextRange>;
	syntaxError: TextRange | null;
}

type SyntaxNode = ReturnType<typeof jsonLanguage.parser.parse>['topNode'];

// Reading a large text is slow, and after each edit several parts of the window ask about the same one.
let latest: { jsonText: string; positions: JsonPositions } | null = null;

/** Finds where every key of the token JSON is written. Works on broken JSON too. */
export function findPositions(jsonText: string): JsonPositions {
	if (latest?.jsonText !== jsonText) latest = { jsonText, positions: readPositions(jsonText) };
	return latest.positions;
}

function readPositions(jsonText: string): JsonPositions {
	const paths = new Map<string, TextRange>();
	const tree = jsonLanguage.parser.parse(jsonText);
	const root = tree.topNode.getChild('Object');
	if (root) collectPaths(root, [], jsonText, paths);

	let syntaxError: TextRange | null = null;
	tree.iterate({
		enter(node) {
			if (node.type.isError && !syntaxError) syntaxError = { from: node.from, to: node.to };
		},
	});
	return { paths, syntaxError };
}

function collectPaths(object: SyntaxNode, parentPath: string[], jsonText: string, paths: Map<string, TextRange>): void {
	for (const property of object.getChildren('Property')) {
		const key = property.getChild('PropertyName');
		if (!key) continue;

		const name = readKey(jsonText.slice(key.from, key.to));
		// Errors name a token without $self, the key that lets it be a group as well.
		const path = name === TOKEN_SELF_KEY ? parentPath : [...parentPath, name];
		const child = property.getChild('Object');
		const target = child ?? property.lastChild ?? key;
		paths.set(path.join('.'), child ? rangeOf(key) : rangeOf(target));
		if (child) collectPaths(child, path, jsonText, paths);
	}
}

/** Returns the key that a quoted JSON string stands for. */
export function readKey(quoted: string): string {
	try {
		return String(JSON.parse(quoted));
	} catch {
		// A key with a bad escape is a syntax error, reported by its own position.
		return quoted;
	}
}

function rangeOf({ from, to }: SyntaxNode): TextRange {
	return { from, to };
}

export interface ReferencePosition extends TextRange {
	/** The path as written between the braces. */
	path: string;
}

const REFERENCE = /\{([^{}"]+)\}/g;

/** Finds every token reference written in a value, without its braces. */
export function findReferences(jsonText: string): ReferencePosition[] {
	const references: ReferencePosition[] = [];
	jsonLanguage.parser.parse(jsonText).iterate({
		enter({ name, node }) {
			if (name !== 'Property') return;
			const key = node.getChild('PropertyName');
			if (!key || readKey(jsonText.slice(key.from, key.to)) !== TOKEN_VALUE_KEY) return;

			for (const match of jsonText.slice(key.to, node.to).matchAll(REFERENCE)) {
				const from = key.to + match.index + 1;
				references.push({ path: readKey(`"${match[1]}"`), from, to: from + match[1].length });
			}
			return false;
		},
	});
	return references;
}

/** Returns the most exact place for an error: the wrong part of the value, the value, or the token. */
export function locateError(error: ValidationError, { paths, syntaxError }: JsonPositions, jsonText: string): TextRange | null {
	if (error.collection === JSON_SYNTAX_SOURCE && error.token === '') return syntaxError;

	const tokenPath = error.token === '' ? error.collection : `${error.collection}.${error.token}`;
	const valuePath = `${tokenPath}.${TOKEN_VALUE_KEY}`;
	const range = paths.get(`${valuePath}.${error.mode}`) ?? paths.get(valuePath) ?? paths.get(tokenPath);
	return range ? narrowToCulprit(range, error.culprit, jsonText) : null;
}

function narrowToCulprit(range: TextRange, culprit: string | undefined, jsonText: string): TextRange {
	if (!culprit) return range;
	const written = escapeForJson(culprit);
	// The last one: an amount comes after the token, whose name may hold the same digits.
	const index = jsonText.slice(range.from, range.to).lastIndexOf(written);
	if (index === -1) return range;
	return { from: range.from + index, to: range.from + index + written.length };
}

/** Returns the text as it stands inside a JSON string, without the quotes around it. */
export function escapeForJson(text: string): string {
	return JSON.stringify(text).slice(1, -1);
}

/** Returns the 1-based line of a position. */
export function lineNumberAt(jsonText: string, position: number): number {
	return jsonText.slice(0, position).split('\n').length;
}
