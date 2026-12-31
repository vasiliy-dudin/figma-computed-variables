import { autocompletion } from '@codemirror/autocomplete';
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import { ensureSyntaxTree } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { listReferences } from '@core/references';
import { createTokenMap } from '@core/tokenUtils';
import type { RGBA } from '@core/types';
import { tokenModel } from './tokenModel';
import type { TokenModel } from './tokenModel';
import { escapeForJson } from './tokenPositions';
import { createSwatch } from './valueLabel';

interface ReferenceOption extends Completion {
	color?: RGBA;
}

const OPEN_REFERENCE = /\{[^{}"]*$/;
const REFERENCE_TEXT = /^[^{}"]*$/;
const REST_OF_REFERENCE = /^[^{}"]*(?=\})/;
const CLOSING_BRACE = '}';
// The editor reads a large text in parts; the part up to the cursor may still be missing.
const MAX_PARSE_MS = 50;
// Before the label, which CodeMirror puts at 50.
const SWATCH_POSITION = 20;

/** Suggests tokens after an opening brace inside a value. */
export function completeReference(context: CompletionContext): CompletionResult | null {
	const opening = context.matchBefore(OPEN_REFERENCE);
	if (!opening) return null;

	const tree = ensureSyntaxTree(context.state, context.pos, MAX_PARSE_MS);
	if (tree?.resolveInner(context.pos, -1).name !== 'String') return null;

	return { from: opening.from + 1, options: listOptions(context.state.field(tokenModel)), validFor: REFERENCE_TEXT };
}

function listOptions({ json, values }: TokenModel): ReferenceOption[] {
	const colors = new Map<string, RGBA>();
	for (const { collection, token, result } of values) {
		const path = `${collection}.${token}`;
		if (result.kind === 'value' && typeof result.value === 'object' && !colors.has(path)) colors.set(path, result.value);
	}
	return listReferences(json, createTokenMap(json)).map(({ path, fullPath, collection }) => ({
		label: path,
		detail: collection,
		color: colors.get(fullPath),
		apply: insertReference,
	}));
}

function insertReference(view: EditorView, { label }: Completion, from: number, to: number): void {
	const path = escapeForJson(label);
	const lineEnd = view.state.doc.lineAt(to).to;
	const rest = view.state.sliceDoc(to, lineEnd).match(REST_OF_REFERENCE);
	const change = rest ? { from, to: to + rest[0].length, insert: path } : { from, to, insert: path + CLOSING_BRACE };
	view.dispatch({
		changes: change,
		selection: { anchor: from + path.length + 1 },
		userEvent: 'input.complete',
	});
}

function renderSwatch(option: ReferenceOption): Node | null {
	return option.color ? createSwatch(option.color) : null;
}

export const referenceCompletion: Extension = autocompletion({
	override: [completeReference],
	icons: false,
	addToOptions: [{ render: renderSwatch, position: SWATCH_POSITION }],
});
