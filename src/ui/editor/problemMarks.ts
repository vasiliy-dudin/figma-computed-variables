import { setDiagnostics } from '@codemirror/lint';
import type { Diagnostic } from '@codemirror/lint';
import type { EditorView } from '@codemirror/view';
import type { ValidationError } from '@core/types';
import { replaceRange } from './showRange';
import { escapeForJson, findPositions, locateError } from './tokenPositions';
import type { TextRange } from './tokenPositions';

export interface Repair {
	/** For the button. */
	label: string;
	/** What to write in place of the range. */
	text: string;
}

/** Returns how to repair the error at this range, or null when there is no single repair. */
export function repairFor({ culprit, replacement }: ValidationError, { from, to }: TextRange, jsonText: string): Repair | null {
	if (!culprit || !replacement) return null;
	// The range is the whole value when the culprit was not found in it: replacing that would break the JSON.
	if (jsonText.slice(from, to) !== escapeForJson(culprit)) return null;
	return { label: `Change to ${replacement.replace(/[{}]/g, '')}`, text: escapeForJson(replacement) };
}

/** Underlines every error that has a place in the text. */
export function markProblems(view: EditorView, errors: ValidationError[]): void {
	const text = view.state.doc.toString();
	const positions = findPositions(text);
	const diagnostics = errors.flatMap((error): Diagnostic[] => {
		const range = locateError(error, positions, text);
		return range ? [{ ...range, severity: 'error', message: error.message, actions: repairActions(repairFor(error, range, text)) }] : [];
	});
	view.dispatch(setDiagnostics(view.state, diagnostics));
}

function repairActions(repair: Repair | null): Diagnostic['actions'] {
	return repair ? [{ name: repair.label, apply: (view, from, to) => replaceRange(view, { from, to }, repair.text) }] : [];
}
