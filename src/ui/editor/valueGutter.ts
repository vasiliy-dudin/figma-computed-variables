import { RangeSet, StateField } from '@codemirror/state';
import type { EditorState, Extension } from '@codemirror/state';
import { GutterMarker, gutter } from '@codemirror/view';
import { TOKEN_VALUE_KEY } from '@core/constants';
import { findPositions } from './tokenPositions';
import { tokenModel } from './tokenModel';
import { createSwatch, labelFor } from './valueLabel';
import type { ValueLabel } from './valueLabel';

/** A colour square is about as wide as two characters. */
const SWATCH_CHARACTERS = 2;

class ValueMarker extends GutterMarker {
	constructor(readonly label: ValueLabel) {
		super();
	}

	eq(other: ValueMarker): boolean {
		return JSON.stringify(this.label) === JSON.stringify(other.label);
	}

	get characters(): number {
		return this.label.color ? SWATCH_CHARACTERS : this.label.text.length;
	}

	toDOM(): HTMLElement {
		const { text, color, isMissing } = this.label;
		const dom = document.createElement('span');
		dom.className = isMissing ? 'cm-value cm-value-missing' : 'cm-value';
		dom.title = text;
		dom.append(color ? createSwatch(color) : createText(text));
		return dom;
	}
}

function createText(text: string): HTMLElement {
	const dom = document.createElement('span');
	dom.className = 'cm-value-text';
	dom.textContent = text;
	return dom;
}

function buildMarkers(state: EditorState): RangeSet<ValueMarker> {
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

const valueMarkers = StateField.define<RangeSet<ValueMarker>>({
	create: buildMarkers,
	update(markers, transaction) {
		if (!transaction.docChanged) return markers;
		const { isCurrent } = transaction.state.field(tokenModel);
		return isCurrent ? buildMarkers(transaction.state) : markers.map(transaction.changes);
	},
});

function widestMarker(state: EditorState): ValueMarker {
	let widest = new ValueMarker({ text: '' });
	state.field(valueMarkers).between(0, state.doc.length, (_from, _to, marker) => {
		if (marker.characters > widest.characters) widest = marker;
	});
	return widest;
}

/** A column on the right with what each value comes to. */
export const valueGutter: Extension = [
	tokenModel,
	valueMarkers,
	gutter({
		class: 'cm-value-gutter',
		side: 'after',
		markers: view => view.state.field(valueMarkers),
		// Holds the column's width, which would otherwise follow the values on screen.
		initialSpacer: view => widestMarker(view.state),
		updateSpacer: (spacer, update) => (update.docChanged ? widestMarker(update.state) : spacer),
	}),
];
