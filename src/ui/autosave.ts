export const AUTOSAVE_DELAY_MS = 500;

export interface Autosave {
	/** The editor text changed: save it once it stops changing. */
	textChanged: (text: string) => void;
	/** The text came from storage, so it needs no saving. */
	textLoaded: (text: string) => void;
	/** The storage has the text of the oldest unanswered save. */
	saveSucceeded: () => void;
	/** The last save failed: the next change or saveNow() sends the text again, even an unchanged one. */
	saveFailed: () => void;
	/** Save without waiting, unless the text is already stored. */
	saveNow: () => void;
}

/**
 * Decide when the editor text is saved; returns the events that drive it. onSavedChange tells
 * whether the storage is known to hold the current text.
 */
export function createAutosave(onSave: (text: string) => void, onSavedChange: (isSaved: boolean) => void): Autosave {
	let currentText = '';
	// null when it is unknown what the storage holds, so that any text counts as unsaved.
	let storedText: string | null = '';
	let unansweredSaves = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;

	function reportSaved(): void {
		onSavedChange(unansweredSaves === 0 && currentText === storedText);
	}

	function saveNow(): void {
		clearTimeout(timer);
		if (currentText === storedText) return;
		storedText = currentText;
		unansweredSaves++;
		onSave(currentText);
		reportSaved();
	}

	return {
		textChanged: (text) => {
			currentText = text;
			clearTimeout(timer);
			timer = setTimeout(saveNow, AUTOSAVE_DELAY_MS);
			reportSaved();
		},
		textLoaded: (text) => {
			clearTimeout(timer);
			currentText = text;
			storedText = text;
			reportSaved();
		},
		saveSucceeded: () => {
			unansweredSaves--;
			reportSaved();
		},
		saveFailed: () => {
			unansweredSaves--;
			storedText = null;
			reportSaved();
		},
		saveNow,
	};
}
