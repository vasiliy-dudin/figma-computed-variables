import { JSON_EDITOR_INDENT } from '@core/orderedJson';
import { SavedTokens, TokenJSON } from '@core/types';
import { validateSchema } from '@core/validator';
import { getStorageKeys } from '@plugin/storageKeys';

// The text is kept as written, because parsing it reorders integer-like keys. It is wrapped
// in an object to tell it apart from older entries, which were compact JSON strings.
interface StoredTokens {
	jsonText: string;
}

/**
 * Save token JSON text to Figma clientStorage, scoped to the current file, exactly as written
 */
export async function saveJSON(jsonText: string): Promise<void> {
	try {
		const stored: StoredTokens = { jsonText };
		await figma.clientStorage.setAsync(getStorageKeys().own, stored);
	} catch (err) {
		throw new Error(`Failed to save JSON: ${err instanceof Error ? err.message : String(err)}`);
	}
}

/**
 * Load token JSON from Figma clientStorage, scoped to the current file; returns null if nothing is saved
 */
export async function loadJSON(): Promise<SavedTokens | null> {
	try {
		const stored = await readStoredEntry();
		if (!stored) return null;

		const jsonText = readStoredText(stored);
		return { json: parseTokenJSON(jsonText), jsonText };
	} catch (err) {
		throw new Error(`Failed to load JSON: ${err instanceof Error ? err.message : String(err)}`);
	}
}

/**
 * The file's own entry, or the latest one from before a rename or from an older version. That
 * one is copied to the file's own key at once: it may belong to the file this one was duplicated
 * from, whose later edits must not show up here. It is not deleted for the same reason.
 */
async function readStoredEntry(): Promise<unknown> {
	const { own, earlier } = getStorageKeys();
	const ownEntry: unknown = await figma.clientStorage.getAsync(own);
	if (ownEntry) return ownEntry;

	for (const key of earlier) {
		const entry: unknown = await figma.clientStorage.getAsync(key);
		if (!entry) continue;
		try {
			await figma.clientStorage.setAsync(own, entry);
		} catch (err) {
			// The text is still readable; the next autosave tries again and reports a failure.
			console.error('[readStoredEntry] Could not copy the saved JSON to its new key:', err);
		}
		return entry;
	}
	return null;
}

// The stored text may be an unfinished edit. The editor shows it and reports its errors.
function parseTokenJSON(jsonText: string): TokenJSON | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(jsonText);
	} catch {
		return null;
	}
	const result = validateSchema(parsed);
	return result.valid ? result.data : null;
}

function readStoredText(stored: unknown): string {
	if (isStoredTokens(stored)) return stored.jsonText;
	// Older versions stored compact JSON; format it the way the editor used to show it.
	if (typeof stored === 'string') return JSON.stringify(JSON.parse(stored), null, JSON_EDITOR_INDENT);
	throw new Error('unexpected stored format');
}

function isStoredTokens(value: unknown): value is StoredTokens {
	return typeof value === 'object' && value !== null && 'jsonText' in value && typeof value.jsonText === 'string';
}
