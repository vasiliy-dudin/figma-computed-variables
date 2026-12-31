import { HighlightStyle, syntaxHighlighting, syntaxTree } from '@codemirror/language';
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import type { EditorState, Extension } from '@codemirror/state';

export const HIGHLIGHT_CLASS = {
	name: 'cm-token-name',
	service: 'cm-token-service',
	literal: 'cm-token-literal',
	reference: 'cm-token-reference',
	colorFunction: 'cm-token-function',
} as const;

export interface HighlightRange {
	from: number;
	to: number;
	className: string;
}

const SERVICE_KEY_START = '"$';
const SERVICE_VALUE_KEYS = ['"$type"', '"$description"'];
const EXPRESSION_PARTS = /(?<reference>\{[^{}]*\})|(?<colorFunction>\b[a-zA-Z]+(?=\())/g;

/** Returns what to colour between two positions. Outer ranges come before the ones inside them. */
export function highlightRanges(state: EditorState, from: number, to: number): HighlightRange[] {
	const ranges: HighlightRange[] = [];
	syntaxTree(state).iterate({
		from,
		to,
		enter(node) {
			const text = () => state.sliceDoc(node.from, node.to);
			if (node.name === 'PropertyName') {
				const className = text().startsWith(SERVICE_KEY_START) ? HIGHLIGHT_CLASS.service : HIGHLIGHT_CLASS.name;
				ranges.push({ from: node.from, to: node.to, className });
			} else if (node.name === 'Number') {
				ranges.push({ from: node.from, to: node.to, className: HIGHLIGHT_CLASS.literal });
			} else if (node.name === 'String') {
				const key = node.node.parent?.getChild('PropertyName');
				const isService = key ? SERVICE_VALUE_KEYS.includes(state.sliceDoc(key.from, key.to)) : false;
				ranges.push({ from: node.from, to: node.to, className: isService ? HIGHLIGHT_CLASS.service : HIGHLIGHT_CLASS.literal });
				if (!isService) ranges.push(...expressionRanges(text(), node.from));
			}
		},
	});
	return ranges;
}

function expressionRanges(text: string, offset: number): HighlightRange[] {
	return [...text.matchAll(EXPRESSION_PARTS)].map(match => ({
		from: offset + match.index,
		to: offset + match.index + match[0].length,
		className: match.groups?.reference ? HIGHLIGHT_CLASS.reference : HIGHLIGHT_CLASS.colorFunction,
	}));
}

function buildDecorations(view: EditorView): DecorationSet {
	const ranges = view.visibleRanges.flatMap(({ from, to }) => highlightRanges(view.state, from, to));
	return Decoration.set(ranges.map(r => Decoration.mark({ class: r.className }).range(r.from, r.to)), true);
}

const highlightPlugin = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;

		constructor(view: EditorView) {
			this.decorations = buildDecorations(view);
		}

		update(update: ViewUpdate) {
			const isTreeChanged = syntaxTree(update.startState) !== syntaxTree(update.state);
			if (update.docChanged || update.viewportChanged || isTreeChanged) {
				this.decorations = buildDecorations(update.view);
			}
		}
	},
	{ decorations: plugin => plugin.decorations }
);

/**
 * Colours for token JSON. A plain JSON highlighter cannot tell a token name from "$type",
 * or a {reference} from the text around it.
 */
export const jsonHighlight: Extension = [
	highlightPlugin,
	// basicSetup's own colours are a fallback: any other style, even an empty one, turns them off.
	syntaxHighlighting(HighlightStyle.define([])),
];
