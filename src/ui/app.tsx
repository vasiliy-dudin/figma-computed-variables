import { h } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { openSearchPanel } from "@codemirror/search";
import type { EditorView } from "@codemirror/view";
import { JsonEditor } from "@ui/components/JsonEditor";
import { Toolbar } from "@ui/components/Toolbar";
import { ErrorDisplay } from "@ui/components/ErrorDisplay";
import { ApplyNotice } from "@ui/components/ApplyNotice";
import { applyNoticeFor, importNoticeFor } from "@ui/applyNotice";
import type { ApplyNoticeContent } from "@ui/applyNotice";
import { Footer } from "@ui/components/Footer";
import { Header } from "@ui/components/Header";
import { RenameModal } from "@ui/components/RenameModal";
import { EmptyState } from "@ui/components/EmptyState";
import { StarterHint } from "@ui/components/StarterHint";
import { ResizeHandle } from "@ui/components/ResizeHandle";
import { StorageErrorBanner } from "@ui/components/StorageErrorBanner";
import { Toast } from "@ui/components/Toast";
import { replaceRange, showRange } from "@ui/editor/showRange";
import { createJsonSyntaxError } from "@ui/editor/tokenPositions";
import type { RenameTarget } from "@ui/editor/tokenRename";
import { useAutosave } from "@ui/useAutosave";
import { useToast } from "@ui/useToast";
import { validateText } from "@ui/validateText";
import { generateExampleJSON } from "@core/constants";
import type { ExampleOptions } from "@core/constants";
import { STARTER_EXAMPLE } from "@core/starterExample";
import { countTokens } from "@core/tokenUtils";
import type { TokenJSON, ValidationError } from "@core/types";
import { sendToPlugin, onPluginMessage } from "@ui/messaging";
import type { ApplyStatus } from "@core/messages";

const APPLIED_MESSAGE = 'Applied to Variables';
const LOAD_ERROR_MESSAGE = 'Your saved JSON could not be opened. The next change you make here will replace it.';
const SAVE_ERROR_MESSAGE = 'Your latest changes are not saved. Copy the JSON to keep it.';

function App() {
	const [jsonText, setJsonText] = useState<string>("");
	// Problems in the text itself; they block Apply until the text is fixed.
	const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
	// What the last Apply or Import failed on. The cause may be in Figma, so Apply can be retried.
	const [actionErrors, setActionErrors] = useState<ValidationError[]>([]);
	const [applyNotice, setApplyNotice] = useState<ApplyNoticeContent | null>(null);
	const [tokenCount, setTokenCount] = useState(0);
	const [collectionCount, setCollectionCount] = useState(0);
	// Set while the start screen is offered.
	const [startVariableCount, setStartVariableCount] = useState<number | null>(null);
	const [isStarterHintOpen, setIsStarterHintOpen] = useState(false);
	const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
	const [toast, showToast] = useToast();
	const [applyStatus, setApplyStatus] = useState<ApplyStatus>('idle');
	const [storageError, setStorageError] = useState<string | null>(null);
	const editorViewRef = useRef<EditorView | null>(null);
	const [autosave, isSaved] = useAutosave(jsonText, handleAutosave);
	const errors = useMemo(() => [...validationErrors, ...actionErrors], [validationErrors, actionErrors]);
	const isEditorEmpty = jsonText.trim() === '';

	// Listen for messages from plugin
	useEffect(() => {
		return onPluginMessage((msg) => {
			switch (msg.type) {
				case 'LOAD_JSON':
					if (msg.saved) {
						autosave.textLoaded(msg.saved.jsonText);
						setJsonText(msg.saved.jsonText);
						if (msg.saved.json) updateStats(msg.saved.json);
					}
					break;

				case 'LOAD_ERROR':
					setStorageError(LOAD_ERROR_MESSAGE);
					break;

				case 'IMPORT_SUCCESS':
					setJsonText(msg.jsonText);
					setIsStarterHintOpen(false);
					updateStats(msg.json);
					setActionErrors([]);
					setApplyNotice(importNoticeFor(msg.skippedVariables));
					showToast('Variables imported');
					break;

				case 'IMPORT_ERROR':
					// The editor view is where errors are shown.
					setStartVariableCount(null);
					showActionError(msg.error);
					break;

				case 'APPLY_SUCCESS':
					setIsStarterHintOpen(false);
					setActionErrors([]);
					setApplyNotice(applyNoticeFor(msg.preservedComposedColors, msg.rejectedComposedColors));
					showToast(APPLIED_MESSAGE);
					break;

				case 'APPLY_ERROR':
					setActionErrors(msg.errors);
					setApplyNotice(null);
					break;

				case 'SAVE_SUCCESS':
					autosave.saveSucceeded();
					break;

				case 'SAVE_ERROR':
					autosave.saveFailed();
					setStorageError(SAVE_ERROR_MESSAGE);
					break;

				case 'STARTUP_INFO':
					if (msg.showStartScreen) setStartVariableCount(msg.variableCount);
					break;

				case 'APPLY_STATUS':
					setApplyStatus(msg.state);
					break;
			}
		});
	}, []);

	// Validate JSON when it changes
	useEffect(() => {
		setActionErrors([]);
		const { errors: textErrors, json } = validateText(jsonText);
		setValidationErrors(textErrors);
		if (json) updateStats(json);
	}, [jsonText]);

	// Any text means the user has started, even before the start screen was offered. Clearing the
	// editor later must not bring that screen back.
	useEffect(() => {
		if (!isEditorEmpty) setStartVariableCount(null);
	}, [isEditorEmpty, startVariableCount]);

	function updateStats(json: TokenJSON) {
		setTokenCount(countTokens(json));
		setCollectionCount(Object.keys(json).length);
	}

	function showActionError(message: string): void {
		setActionErrors([{ collection: 'figma', token: '', errorType: 'schema', message }]);
	}

	function handleRenamed(newPath: string): void {
		setRenameTarget(null);
		showToast(`Renamed to ${newPath}`);
	}

	function withEditor(action: (view: EditorView) => void): void {
		if (editorViewRef.current) action(editorViewRef.current);
	}

	function handleLoadExample(options: ExampleOptions): void {
		setJsonText(JSON.stringify(generateExampleJSON(options), null, 2));
		setIsStarterHintOpen(false);
	}

	function handleStartWithExample(): void {
		setJsonText(JSON.stringify(STARTER_EXAMPLE, null, 2));
		setIsStarterHintOpen(true);
	}

	function handleImport(): void {
		sendToPlugin({ type: 'IMPORT_VARIABLES' });
	}

	function handleApply(): void {
		try {
			// Parsed only to report a syntax error here; the plugin reads the text in its written order.
			JSON.parse(jsonText);
			sendToPlugin({ type: 'APPLY_TO_VARIABLES', jsonText });
		} catch (err) {
			setActionErrors([createJsonSyntaxError(`Cannot apply: ${err instanceof Error ? err.message : String(err)}`)]);
		}
	}

	function handleAutosave(text: string): void {
		setStorageError(null);
		sendToPlugin({ type: 'SAVE_JSON', jsonText: text });
	}

	if (startVariableCount !== null && isEditorEmpty) {
		return (
			<div class="layout-column">
				<EmptyState
					variableCount={startVariableCount}
					onImport={handleImport}
					onStartWithExample={handleStartWithExample}
					onStartFromScratch={() => setStartVariableCount(null)}
				/>
				<ResizeHandle />
			</div>
		);
	}

	return (
		<div class="layout-column">
			<Header
				onFind={isEditorEmpty ? undefined : () => withEditor(openSearchPanel)}
				isEditorEmpty={isEditorEmpty}
				onLoadExample={handleLoadExample}
			/>

			<div class="layout-fill">
				<JsonEditor value={jsonText} onChange={setJsonText} errors={errors} onRename={setRenameTarget} viewRef={editorViewRef} />
			</div>

			{errors.length > 0 && (
				<ErrorDisplay
					errors={errors}
					jsonText={jsonText}
					isApplyBlocked={validationErrors.length > 0}
					onShowInEditor={range => withEditor(view => showRange(view, range))}
					onFix={(range, replacement) => withEditor(view => replaceRange(view, range, replacement))}
				/>
			)}

			{storageError && <StorageErrorBanner message={storageError} />}

			{applyNotice && <ApplyNotice notice={applyNotice} onDismiss={() => setApplyNotice(null)} />}

			{isStarterHintOpen && !isEditorEmpty && <StarterHint onClose={() => setIsStarterHintOpen(false)} />}

			<Toolbar
				onImport={handleImport}
				onApply={handleApply}
				onLoadExample={handleStartWithExample}
				hasErrors={validationErrors.length > 0}
				isEmpty={isEditorEmpty}
				applyStatus={applyStatus}
			/>

			<RenameModal
				target={renameTarget}
				jsonText={jsonText}
				viewRef={editorViewRef}
				onClose={() => setRenameTarget(null)}
				onRenamed={handleRenamed}
				onUndoFailed={showActionError}
			/>

			{toast && <Toast key={toast.id} message={toast.message} />}

			<Footer tokenCount={tokenCount} collectionCount={collectionCount} isSaved={isSaved && !isEditorEmpty} />
			<ResizeHandle />
		</div>
	);
}

export default App;
