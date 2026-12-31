import { setDiagnostics } from '@codemirror/lint';
import type { Diagnostic } from '@codemirror/lint';
import type { EditorView } from '@codemirror/view';
import type { ValidationError } from '@core/types';
import { replaceRange } from './showRange';
import { findPositions, locateError } from './tokenPositions';

/** Returns the label of the button that repairs an error, or null when there is no single repair. */
export function fixLabel({ culprit, replacement }: ValidationError): string | null {
	return culprit && replacement ? `Change to ${replacement.replace(/[{}]/g, '')}` : null;
}

/** Underlines every error that has a place in the text. */
export function markProblems(view: EditorView, errors: ValidationError[]): void {
	const text = view.state.doc.toString();
	const positions = findPositions(text);
	const diagnostics = errors.flatMap((error): Diagnostic[] => {
		const range = locateError(error, positions, text);
		return range ? [{ ...range, severity: 'error', message: error.message, actions: fixActions(error) }] : [];
	});
	view.dispatch(setDiagnostics(view.state, diagnostics));
}

function fixActions(error: ValidationError): Diagnostic['actions'] {
	const name = fixLabel(error);
	const { replacement } = error;
	if (!name || !replacement) return [];
	return [{ name, apply: (view, from, to) => replaceRange(view, { from, to }, replacement) }];
}
