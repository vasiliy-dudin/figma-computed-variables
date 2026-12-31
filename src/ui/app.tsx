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
import { EmptyState } from "@ui/components/EmptyState";
import { ResizeHandle } from "@ui/components/ResizeHandle";
import { StorageErrorBanner } from "@ui/components/StorageErrorBanner";
import { Toast } from "@ui/components/Toast";
import { replaceRange, showRange } from "@ui/editor/showRange";
import { createJsonSyntaxError } from "@ui/editor/tokenPositions";
import { useAutosave } from "@ui/useAutosave";
import { useToast } from "@ui/useToast";
import { validateText } from "@ui/validateText";
import { generateExampleJSON } from "@core/constants";
import type { ExampleOptions } from "@core/constants";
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
	const [showEmptyState, setShowEmptyState] = useState(false);
	const [toast, showToast] = useToast();
	const [applyStatus, setApplyStatus] = useState<ApplyStatus>('idle');
	const [storageError, setStorageError] = useState<string | null>(null);
	const editorViewRef = useRef<EditorView | null>(null);
	const autosave = useAutosave(jsonText, handleAutosave);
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
						setShowEmptyState(false);
					}
					break;

				case 'LOAD_ERROR':
					setStorageError(LOAD_ERROR_MESSAGE);
					break;

				case 'IMPORT_SUCCESS':
					setJsonText(msg.jsonText);
					updateStats(msg.json);
					setActionErrors([]);
					setApplyNotice(importNoticeFor(msg.skippedVariables));
					showToast('Variables imported');
					break;

				case 'IMPORT_ERROR':
					setActionErrors([{ collection: 'figma', token: '', errorType: 'schema', message: msg.error }]);
					break;

				case 'APPLY_SUCCESS':
					setActionErrors([]);
					setApplyNotice(applyNoticeFor(msg.preservedComposedColors, msg.rejectedComposedColors));
					showToast(APPLIED_MESSAGE);
					break;

				case 'APPLY_ERROR':
					setActionErrors(msg.errors);
					setApplyNotice(null);
					break;

				case 'SAVE_ERROR':
					autosave.saveFailed();
					setStorageError(SAVE_ERROR_MESSAGE);
					break;

				case 'STARTUP_INFO':
					if (!msg.hasVariables) {
						setShowEmptyState(true);
					}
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

	function updateStats(json: TokenJSON) {
		setTokenCount(countTokens(json));
		setCollectionCount(Object.keys(json).length);
	}

	function withEditor(action: (view: EditorView) => void): void {
		if (editorViewRef.current) action(editorViewRef.current);
	}

	function handleLoadExample(options: ExampleOptions): void {
		setJsonText(JSON.stringify(generateExampleJSON(options), null, 2));
		setShowEmptyState(false);
	}

	function handleStartFromScratch(): void {
		setJsonText("");
		setShowEmptyState(false);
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

	if (showEmptyState) {
		return (
			<div class="layout-column">
				<Header />
				<EmptyState
					onLoadExample={handleLoadExample}
					onStartFromScratch={handleStartFromScratch}
				/>
				<ResizeHandle />
			</div>
		);
	}

	return (
		<div class="layout-column">
			<Header onFind={isEditorEmpty ? undefined : () => withEditor(openSearchPanel)} />

			<div class="layout-fill">
				<JsonEditor value={jsonText} onChange={setJsonText} errors={errors} viewRef={editorViewRef} />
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

			<Toolbar
				onImport={handleImport}
				onApply={handleApply}
				hasErrors={validationErrors.length > 0}
				isEmpty={isEditorEmpty}
				applyStatus={applyStatus}
			/>

			{toast && <Toast key={toast.id} message={toast.message} />}

			<Footer tokenCount={tokenCount} collectionCount={collectionCount} />
			<ResizeHandle />
		</div>
	);
}

export default App;
