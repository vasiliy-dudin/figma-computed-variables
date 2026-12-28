import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import { JsonEditor } from "@ui/components/JsonEditor";
import { Toolbar } from "@ui/components/Toolbar";
import { ErrorDisplay } from "@ui/components/ErrorDisplay";
import { ApplyNotice } from "@ui/components/ApplyNotice";
import { applyNoticeFor } from "@ui/applyNotice";
import type { ApplyNoticeContent } from "@ui/applyNotice";
import { Footer } from "@ui/components/Footer";
import { EmptyState } from "@ui/components/EmptyState";
import { ResizeHandle } from "@ui/components/ResizeHandle";
import { StorageErrorBanner } from "@ui/components/StorageErrorBanner";
import { Toast } from "@ui/components/Toast";
import { useAutosave } from "@ui/useAutosave";
import { generateExampleJSON } from "@core/constants";
import type { ExampleOptions } from "@core/constants";
import { countTokens } from "@core/tokenUtils";
import { validate } from "@core/validator";
import type { TokenJSON, ValidationError } from "@core/types";
import { sendToPlugin, onPluginMessage } from "@ui/messaging";
import type { ApplyStatus } from "@core/messages";

const APPLIED_MESSAGE = 'Applied to Variables';
const LOAD_ERROR_MESSAGE = 'Your saved JSON could not be opened. The next change you make here will replace it.';
const SAVE_ERROR_MESSAGE = 'Your latest changes are not saved. Copy the JSON to keep it.';

function App() {
	const [jsonText, setJsonText] = useState<string>("");
	const [errors, setErrors] = useState<ValidationError[]>([]);
	const [applyNotice, setApplyNotice] = useState<ApplyNoticeContent | null>(null);
	const [tokenCount, setTokenCount] = useState(0);
	const [collectionCount, setCollectionCount] = useState(0);
	const [showEmptyState, setShowEmptyState] = useState(false);
	const [toastState, setToastState] = useState<{ message: string; id: number } | null>(null);
	const [isDocsDropdownOpen, setIsDocsDropdownOpen] = useState(false);
	const [applyStatus, setApplyStatus] = useState<ApplyStatus>('idle');
	const [storageError, setStorageError] = useState<string | null>(null);
	const autosave = useAutosave(jsonText, handleAutosave);

	function showToast(message: string): void {
		setToastState({ message, id: Date.now() });
	}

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
					setErrors([]);
					setApplyNotice(null);
					showToast('Variables imported');
					break;

				case 'IMPORT_ERROR':
					setErrors([{ collection: 'import', token: '', errorType: 'schema', message: msg.error }]);
					break;

				case 'APPLY_SUCCESS':
					setErrors([]);
					setApplyNotice(applyNoticeFor(msg.preservedComposedColors, msg.rejectedComposedColors));
					showToast(APPLIED_MESSAGE);
					break;

				case 'APPLY_ERROR':
					setErrors(msg.errors);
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

	// Clear toast after animation completes
	useEffect(() => {
		if (!toastState) return;
		const timer = setTimeout(() => setToastState(null), 2000);
		return () => clearTimeout(timer);
	}, [toastState]);

	// Validate JSON when it changes
	useEffect(() => {
		if (jsonText.trim() === '') {
			setErrors([]);
			setTokenCount(0);
			setCollectionCount(0);
			return;
		}

		try {
			const parsed = JSON.parse(jsonText);
			const result = validate(parsed);

			if (result.valid) {
				setErrors([]);
				updateStats(result.data);
			} else {
				setErrors(result.errors);
			}
		} catch (err) {
			setErrors([{
				collection: 'json',
				token: '',
				errorType: 'syntax',
				message: `JSON Parse Error: ${err instanceof Error ? err.message : String(err)}`
			}]);
		}
	}, [jsonText]);

	function updateStats(json: TokenJSON) {
		setTokenCount(countTokens(json));
		setCollectionCount(Object.keys(json).length);
	}

	function handleOpenDocsDropdown(): void {
		setIsDocsDropdownOpen(true);
	}

	function handleCloseDocsDropdown(): void {
		setIsDocsDropdownOpen(false);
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
			setErrors([{
				collection: 'json',
				token: '',
				errorType: 'syntax',
				message: `Cannot apply: ${err instanceof Error ? err.message : String(err)}`
			}]);
		}
	}

	function handleAutosave(text: string): void {
		setStorageError(null);
		sendToPlugin({ type: 'SAVE_JSON', jsonText: text });
	}

	if (showEmptyState) {
		return (
			<div class="layout-column">
				<EmptyState
					onLoadExample={handleLoadExample}
					onStartFromScratch={handleStartFromScratch}
				/>
				<Footer tokenCount={tokenCount} collectionCount={collectionCount} />
				<ResizeHandle />
			</div>
		);
	}

	return (
		<div class="layout-column">
			<div class="layout-fill">
				<JsonEditor value={jsonText} onChange={setJsonText} />
			</div>

			{errors.length > 0 && (
				<div class="flex-shrink-0">
					<ErrorDisplay errors={errors} />
				</div>
			)}

			{storageError && (
				<div class="flex-shrink-0">
					<StorageErrorBanner message={storageError} />
				</div>
			)}

			{applyNotice && (
				<div class="flex-shrink-0">
					<ApplyNotice notice={applyNotice} onDismiss={() => setApplyNotice(null)} />
				</div>
			)}

			<Toolbar
				onImport={handleImport}
				onApply={handleApply}
				hasErrors={errors.length > 0}
				isEmpty={jsonText.trim() === ''}
				applyStatus={applyStatus}
				onOpenDocsDropdown={handleOpenDocsDropdown}
				onCloseDocsDropdown={handleCloseDocsDropdown}
				isDocsDropdownOpen={isDocsDropdownOpen}
			/>

			{toastState && <Toast key={toastState.id} message={toastState.message} />}

			<Footer tokenCount={tokenCount} collectionCount={collectionCount} />
			<ResizeHandle />
		</div>
	);
}

export default App;
