const FILE_ID_KEY = 'computed-variables-file-id';
const FILE_NAMES_KEY = 'computed-variables-file-names';
const STORAGE_KEY_PREFIX = 'computed-variables-json';

export interface StorageKeys {
	// Where this file's text is saved.
	own: string;
	// Where it may still be from before, newest first: under the file's earlier names, then
	// under the key older versions of the plugin used.
	earlier: string[];
}

// clientStorage is shared across every file the user opens with this plugin,
// not scoped per file. figma.fileKey needs enablePrivatePluginApi (org-only)
// and figma.root.id is constant ("0:0") in every file, so neither can tell
// files apart. Instead we persist our own id inside the file via pluginData
// (which is embedded in the .fig document) and use it to namespace clientStorage.
function getFileId(): string {
	const existing = figma.root.getPluginData(FILE_ID_KEY);
	if (existing) return existing;

	const generated = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
	figma.root.setPluginData(FILE_ID_KEY, generated);
	return generated;
}

/**
 * Every name this file has had, oldest first; a name it got back is listed again. Kept inside
 * the file, so that everyone who opens it after a rename can find the text they saved before.
 */
function getFileNames(): string[] {
	const currentName = figma.root.name;
	const known = readKnownNames();
	if (known[known.length - 1] === currentName) return known;

	const names = [...known, currentName];
	figma.root.setPluginData(FILE_NAMES_KEY, JSON.stringify(names));
	return names;
}

function readKnownNames(): string[] {
	const stored = figma.root.getPluginData(FILE_NAMES_KEY);
	if (!stored) return [];
	try {
		const parsed: unknown = JSON.parse(stored);
		return Array.isArray(parsed) ? parsed.filter((name): name is string => typeof name === 'string') : [];
	} catch (err) {
		console.warn('[readKnownNames] Ignoring an unreadable list of file names:', err);
		return [];
	}
}

/**
 * Keys of the current file's entry in clientStorage. Duplicating a file copies its id, so the
 * file name is part of the key: Figma names a duplicate differently, and the two files stop
 * overwriting each other's text. The name's position in the history is part of the key too: a
 * file that gets an old name back must not find the outdated text saved under it. Synchronous,
 * so concurrent saves and loads cannot interleave while the id is being generated.
 */
export function getStorageKeys(): StorageKeys {
	const fileKey = `${STORAGE_KEY_PREFIX}:${getFileId()}`;
	const [own, ...earlier] = getFileNames().map((name, position) => `${fileKey}:${position}:${name}`).reverse();
	return { own, earlier: [...earlier, fileKey] };
}
