import { RangeSetBuilder, countColumn } from '@codemirror/state';
import type { EditorState, Extension } from '@codemirror/state';
import { Decoration, ViewPlugin } from '@codemirror/view';
import type { DecorationSet, EditorView, ViewUpdate } from '@codemirror/view';

const DEFAULT_STEP = 2;

/** Returns how many columns one level takes in the text: the most common step to a deeper line. */
export function indentStep({ doc, tabSize }: EditorState): number {
	const counts = new Map<number, number>();
	let previous = 0;
	for (const line of doc.iterLines()) {
		const indent = indentOf(line, tabSize);
		if (indent === null) continue;
		if (indent > previous) counts.set(indent - previous, (counts.get(indent - previous) ?? 0) + 1);
		previous = indent;
	}
	const [mostCommon] = [...counts].sort((a, b) => b[1] - a[1]);
	return mostCommon?.[0] ?? DEFAULT_STEP;
}

/** Returns the width of the indent in columns; an empty line takes the deeper of its neighbours, so that the guides do not break. */
export function guideColumns(state: EditorState, lineNumber: number): number {
	const own = indentOf(state.doc.line(lineNumber).text, state.tabSize);
	return own ?? Math.max(nearestIndent(state, lineNumber, -1), nearestIndent(state, lineNumber, 1));
}

function nearestIndent({ doc, tabSize }: EditorState, lineNumber: number, direction: -1 | 1): number {
	for (let n = lineNumber + direction; n >= 1 && n <= doc.lines; n += direction) {
		const indent = indentOf(doc.line(n).text, tabSize);
		if (indent !== null) return indent;
	}
	return 0;
}

function indentOf(line: string, tabSize: number): number | null {
	const textStart = line.search(/\S/);
	return textStart === -1 ? null : countColumn(line, tabSize, textStart);
}

function buildGuides({ state, visibleRanges }: EditorView, step: number): DecorationSet {
	const builder = new RangeSetBuilder<Decoration>();
	for (const { from, to } of visibleRanges) {
		const lastLine = state.doc.lineAt(to).number;
		for (let n = state.doc.lineAt(from).number; n <= lastLine; n++) {
			const columns = guideColumns(state, n);
			if (columns === 0) continue;
			const style = `--indent-width: ${columns}ch; --indent-step: ${step}ch`;
			const { from: lineStart } = state.doc.line(n);
			builder.add(lineStart, lineStart, Decoration.line({ class: 'cm-indent-guides', attributes: { style } }));
		}
	}
	return builder.finish();
}

class IndentGuides {
	private step: number;
	decorations: DecorationSet;

	constructor(view: EditorView) {
		this.step = indentStep(view.state);
		this.decorations = buildGuides(view, this.step);
	}

	update({ view, docChanged, viewportChanged }: ViewUpdate): void {
		if (docChanged) this.step = indentStep(view.state);
		if (docChanged || viewportChanged) this.decorations = buildGuides(view, this.step);
	}
}

/** Vertical lines that show how deep each line is nested. */
export const indentGuides: Extension = ViewPlugin.fromClass(IndentGuides, { decorations: plugin => plugin.decorations });
