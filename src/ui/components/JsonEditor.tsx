import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { EditorView, basicSetup } from 'codemirror';
import { keymap, placeholder } from '@codemirror/view';
import { json } from '@codemirror/lang-json';
import { EditorState, Transaction } from '@codemirror/state';
import type { RefObject } from 'preact';
import type { ValidationError } from '@core/types';
import { keepCursorVisible } from '@ui/editor/cursorVisibility';
import { editorTheme } from '@ui/editor/editorTheme';
import { indentGuides } from '@ui/editor/indentGuides';
import { jsonHighlight } from '@ui/editor/jsonHighlight';
import { markProblems } from '@ui/editor/problemMarks';
import { redoKeys } from '@ui/editor/redoKeys';
import { referenceCompletion } from '@ui/editor/referenceCompletion';
import { searchPanel } from '@ui/editor/searchPanel';
import { stableWidth } from '@ui/editor/stableWidth';
import { followUndoneRenames } from '@ui/editor/tokenRename';
import type { RenameTarget } from '@ui/editor/tokenRename';
import { valueGutter } from '@ui/editor/valueGutter';
import { sendToPlugin } from '@ui/messaging';

const PLACEHOLDER = 'Paste your JSON here';

interface JsonEditorProps {
	value: string;
	onChange: (value: string) => void;
	/** Underlined in the text. Must stay the same array until the errors change. */
	errors: ValidationError[];
	/** Asked for from the search panel. Only the first one is used, so it must not depend on later state. */
	onRename: (target: RenameTarget) => void;
	/** Only the first one is used, like onRename. */
	onSearchOpenChange: (isOpen: boolean) => void;
	/** Filled with the editor, so that buttons outside it can open search or show a line. */
	viewRef: RefObject<EditorView | null>;
}

export function JsonEditor({ value, onChange, errors, onRename, onSearchOpenChange, viewRef }: JsonEditorProps) {
	const editorRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!editorRef.current) return;

		const startState = EditorState.create({
			doc: value,
			extensions: [
				basicSetup,
				redoKeys,
				placeholder(PLACEHOLDER),
				json(),
				editorTheme,
				jsonHighlight,
				indentGuides,
				searchPanel({ onRename, onOpenChange: onSearchOpenChange }),
				followUndoneRenames(rename => sendToPlugin({ type: 'RENAME_VARIABLE', rename })),
				valueGutter,
				stableWidth,
				referenceCompletion,
				keepCursorVisible(),
				keymap.of([
					{
						key: 'Tab',
						run(view) {
							const { state } = view;
							const hasSelection = state.selection.ranges.some(r => !r.empty);

							if (!hasSelection) {
								view.dispatch(state.update(
									state.replaceSelection('  '),
									{ scrollIntoView: true, userEvent: 'input' }
								));
								return true;
							}

							const processedLines = new Set<number>();
							const changes: { from: number; insert: string }[] = [];

							for (const range of state.selection.ranges) {
								const fromLine = state.doc.lineAt(range.from);
								const toLine = state.doc.lineAt(range.to);

								for (let n = fromLine.number; n <= toLine.number; n++) {
									if (processedLines.has(n)) continue;
									processedLines.add(n);
									changes.push({ from: state.doc.line(n).from, insert: '  ' });
								}
							}

							view.dispatch(state.update({ changes, scrollIntoView: true, userEvent: 'input' }));
							return true;
						},
					},
					{
						key: 'Shift-Tab',
						run(view) {
							const { state } = view;
							const processedLines = new Set<number>();
							const changes: { from: number; to: number }[] = [];

							for (const range of state.selection.ranges) {
								const fromLine = state.doc.lineAt(range.from);
								const toLine = state.doc.lineAt(range.to);

								for (let n = fromLine.number; n <= toLine.number; n++) {
									if (processedLines.has(n)) continue;
									processedLines.add(n);

									const line = state.doc.line(n);
									const spaces = line.text.match(/^ {1,2}/)?.[0].length ?? 0;
									if (spaces > 0) {
										changes.push({ from: line.from, to: line.from + spaces });
									}
								}
							}

							if (changes.length === 0) return false;
							view.dispatch(state.update({ changes, scrollIntoView: true, userEvent: 'input' }));
							return true;
						},
					},
				]),
				EditorView.updateListener.of((update) => {
					if (update.docChanged && !update.transactions.some(tr => tr.annotation(Transaction.remote))) {
						onChange(update.state.doc.toString());
					}
				}),
			],
		});

		viewRef.current = new EditorView({
			state: startState,
			parent: editorRef.current,
		});

		return () => {
			viewRef.current?.destroy();
		};
	}, []);

	// Sync editor content when value is updated externally (e.g. Import, Load).
	// After user input, value === doc.toString() so no dispatch occurs — no infinite loop.
	useEffect(() => {
		if (viewRef.current && value !== viewRef.current.state.doc.toString()) {
			viewRef.current.dispatch({
				changes: {
					from: 0,
					to: viewRef.current.state.doc.length,
					insert: value,
				},
				annotations: Transaction.remote.of(true),
			});
		}
	}, [value]);

	// After the sync above, so that the errors are placed in the text they describe.
	useEffect(() => {
		if (viewRef.current) markProblems(viewRef.current, errors);
	}, [errors]);

	return <div ref={editorRef} class="editor-container" />;
}
