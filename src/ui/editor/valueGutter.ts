import { RangeSet, StateField } from '@codemirror/state';
import type { EditorState, Extension } from '@codemirror/state';
import { GutterMarker, gutter } from '@codemirror/view';
import { TOKEN_VALUE_KEY } from '@core/constants';
import { findPositions } from './tokenPositions';
import { tokenModel } from './tokenModel';
import { createSwatch, labelFor } from './valueLabel';
import type { ValueLabel } from './valueLabel';

class ValueMarker extends GutterMarker {
	constructor(readonly label: ValueLabel) {
		super();
	}

	eq(other: ValueMarker): boolean {
		return JSON.stringify(this.label) === JSON.stringify(other.label);
	}

	toDOM(): HTMLElement {
		const { text, color, isMissing } = this.label;
		const dom = document.createElement('span');
		dom.className = isMissing ? 'cm-value cm-value-missing' : 'cm-value';
		dom.title = text;
		if (color) dom.append(createSwatch(color));
		if (text) {
			const textDom = document.createElement('span');
			textDom.className = color ? 'cm-value-text cm-value-color-text' : 'cm-value-text';
			textDom.textContent = text;
			dom.append(textDom);
		}
		return dom;
	}
}

function buildMarkers(state: EditorState): RangeSet<GutterMarker> {
	const { paths } = findPositions(state.doc.toString());
	const labelsByLine = new Map<number, ValueLabel[]>();
	for (const computed of state.field(tokenModel).values) {
		const { collection, token, mode } = computed;
		const label = labelFor(computed);
		const range = paths.get([collection, token, TOKEN_VALUE_KEY, ...(mode === undefined ? [] : [mode])].join('.'));
		if (!label || !range) continue;
		const lineStart = state.doc.lineAt(range.from).from;
		labelsByLine.set(lineStart, [...(labelsByLine.get(lineStart) ?? []), label]);
	}
	// Beside a line with several values it would be unclear which one a label belongs to.
	const markers = [...labelsByLine].flatMap(([lineStart, labels]) =>
		labels.length === 1 ? [new ValueMarker(labels[0]).range(lineStart)] : []
	);
	return RangeSet.of(markers, true);
}

const valueMarkers = StateField.define<RangeSet<GutterMarker>>({
	create: buildMarkers,
	update(markers, transaction) {
		if (!transaction.docChanged) return markers;
		const { isCurrent } = transaction.state.field(tokenModel);
		return isCurrent ? buildMarkers(transaction.state) : markers.map(transaction.changes);
	},
});

/** A column on the right with what each value comes to. */
export const valueGutter: Extension = [
	tokenModel,
	valueMarkers,
	gutter({ class: 'cm-value-gutter', side: 'after', markers: view => view.state.field(valueMarkers) }),
];
