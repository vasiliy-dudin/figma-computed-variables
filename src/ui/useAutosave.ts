import { useEffect, useState } from 'preact/hooks';
import { createAutosave } from '@ui/autosave';
import type { Autosave } from '@ui/autosave';

/**
 * Autosave the text after changes and when the plugin window loses focus; returns the autosave to
 * report loads and failures to. Only the first onSave is used, so it must not depend on later state.
 */
export function useAutosave(text: string, onSave: (text: string) => void): Autosave {
	const [autosave] = useState(() => createAutosave(onSave));

	useEffect(() => {
		autosave.textChanged(text);
	}, [text]);

	// Closing the plugin gives this window no reliable last event. Losing focus is the closest
	// one: it is meant to catch a click on the close button, which Figma does not document.
	useEffect(() => {
		window.addEventListener('blur', autosave.saveNow);
		return () => window.removeEventListener('blur', autosave.saveNow);
	}, []);

	return autosave;
}
