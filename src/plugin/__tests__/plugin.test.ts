import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import type { PluginToUIMessage, UIToPluginMessage } from '@core/messages';
import { activateEmptyFileMock } from './writerTestKit';

// plugin.ts starts itself on import; these stand in for the Figma channel it talks through.
vi.mock('monorepo-networker', () => ({ Networker: { initialize: vi.fn() } }));
vi.mock('@common/networkSides', () => ({ PLUGIN: {}, UI: {} }));
vi.mock('@plugin/plugin.network', () => ({ PLUGIN_CHANNEL: {} }));
vi.mock('@plugin/messaging', () => ({ sendToUI: vi.fn(), onUIMessage: vi.fn() }));

const FILE_ID = 'file-1';
const FILE_NAME = 'Design system';
const STORAGE_KEY = `computed-variables-json:${FILE_ID}:0:${FILE_NAME}`;

// A plain object lists "2024" and "100" first; the plugin must keep the order as written.
const WRITTEN_TEXT = `{
  "semantic": {
    "gray": {
      "base": { "$type": "number", "$value": 1 },
      "100": { "$type": "number", "$value": 2 }
    }
  },
  "2024": { "size": { "$type": "number", "$value": 4 } }
}`;

type UIMessageHandler = (msg: UIToPluginMessage) => Promise<void> | void;
type SendToUI = Mock<(msg: PluginToUIMessage) => void>;

interface StartedPlugin {
	handleMessage: UIMessageHandler;
	sent: SendToUI;
}

/** Add what plugin.ts needs beyond figma.variables to the stubbed figma global. */
function addPluginHost(storage: Map<string, unknown>): void {
	const figmaGlobal = (globalThis as unknown as { figma: Record<string, unknown> }).figma;
	Object.assign(figmaGlobal, {
		showUI: () => {},
		ui: { resize: () => {} },
		root: {
			name: FILE_NAME,
			getPluginData: (key: string) => (key === 'computed-variables-file-id' ? FILE_ID : ''),
			setPluginData: () => {},
		},
		clientStorage: {
			getAsync: async (key: string) => storage.get(key),
			setAsync: async (key: string, value: unknown) => {
				storage.set(key, value);
			},
		},
	});
	vi.stubGlobal('__html__', '');
}

/** Load a fresh plugin.ts, as Figma does when the plugin opens; returns its UI message handler. */
async function startPlugin(): Promise<StartedPlugin> {
	// resetModules re-runs plugin.ts but keeps the mocked messaging functions, so clear their calls.
	vi.clearAllMocks();
	vi.resetModules();
	const messaging = await import('@plugin/messaging');
	await import('../plugin');

	const onUIMessage = vi.mocked(messaging.onUIMessage);
	await vi.waitFor(() => expect(onUIMessage).toHaveBeenCalled());
	return { handleMessage: onUIMessage.mock.calls[0][0], sent: vi.mocked(messaging.sendToUI) };
}

function sentOfType<T extends PluginToUIMessage['type']>(sent: SendToUI, type: T): Extract<PluginToUIMessage, { type: T }>[] {
	return sent.mock.calls
		.map(([message]) => message)
		.filter((message): message is Extract<PluginToUIMessage, { type: T }> => message.type === type);
}

describe('plugin messages — written order', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('Apply creates collections and variables in the order the text is written', async () => {
		const file = activateEmptyFileMock();
		addPluginHost(new Map());
		const { handleMessage, sent } = await startPlugin();

		await handleMessage({ type: 'APPLY_TO_VARIABLES', jsonText: WRITTEN_TEXT });
		await vi.waitFor(() => expect(sentOfType(sent, 'APPLY_SUCCESS')).toHaveLength(1));

		expect(file.collections.map(c => c.name)).toEqual(['semantic', '2024']);
		expect(file.collections[0].variableIds.map(id => file.variables.get(id)?.name)).toEqual(['gray/base', 'gray/100']);
	});
});

describe('plugin messages — rename', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('finishes the rename before an Apply sent right after it, so no second variable appears', async () => {
		const file = activateEmptyFileMock();
		addPluginHost(new Map());
		const { handleMessage, sent } = await startPlugin();
		const textWith = (name: string): string => JSON.stringify({ base: { [name]: { $type: 'number', $value: 1 } } });
		await handleMessage({ type: 'APPLY_TO_VARIABLES', jsonText: textWith('gap') });
		await vi.waitFor(() => expect(sentOfType(sent, 'APPLY_SUCCESS')).toHaveLength(1));

		void handleMessage({ type: 'RENAME_VARIABLE', rename: { collection: 'base', from: 'gap', to: 'space' } });
		void handleMessage({ type: 'APPLY_TO_VARIABLES', jsonText: textWith('space') });
		await vi.waitFor(() => expect(sentOfType(sent, 'APPLY_SUCCESS')).toHaveLength(2));

		expect(sentOfType(sent, 'RENAME_SUCCESS').map(message => message.rename)).toEqual([{ collection: 'base', from: 'gap', to: 'space' }]);
		expect([...file.variables.values()].map(variable => variable.name)).toEqual(['space']);
	});

	it('reports a refused rename, and Apply still works after it', async () => {
		const file = activateEmptyFileMock();
		addPluginHost(new Map());
		const { handleMessage, sent } = await startPlugin();
		const jsonText = JSON.stringify({ base: { a: { $type: 'number', $value: 1 }, b: { $type: 'number', $value: 2 } } });
		await handleMessage({ type: 'APPLY_TO_VARIABLES', jsonText });
		await vi.waitFor(() => expect(sentOfType(sent, 'APPLY_SUCCESS')).toHaveLength(1));

		await handleMessage({ type: 'RENAME_VARIABLE', rename: { collection: 'base', from: 'a', to: 'b' } });
		expect(sentOfType(sent, 'RENAME_ERROR').map(message => message.rename)).toEqual([{ collection: 'base', from: 'a', to: 'b' }]);

		await handleMessage({ type: 'APPLY_TO_VARIABLES', jsonText });
		await vi.waitFor(() => expect(sentOfType(sent, 'APPLY_SUCCESS')).toHaveLength(2));
		expect([...file.variables.values()].map(variable => variable.name)).toEqual(['a', 'b']);
	});
});

describe('plugin messages — import', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('reports a failed import as an import error, not as an Apply error', async () => {
		activateEmptyFileMock();
		addPluginHost(new Map());
		const { handleMessage, sent } = await startPlugin();
		vi.spyOn(figma.variables, 'getLocalVariableCollectionsAsync').mockRejectedValue(new Error('no access'));

		await handleMessage({ type: 'IMPORT_VARIABLES' });
		expect(sentOfType(sent, 'IMPORT_ERROR').map(message => message.error)).toEqual(['no access']);
		expect(sentOfType(sent, 'APPLY_ERROR')).toHaveLength(0);
	});
});

describe('plugin messages — saving and loading', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each([
		['valid JSON', WRITTEN_TEXT],
		['JSON with a syntax error', '{ "semantic": { "gray": '],
		['JSON that is not a token tree', '[1, 2]'],
		['an empty text', ''],
	])('Save stores %s as written, and the next start loads it unchanged', async (_name, jsonText) => {
		const storage = new Map<string, unknown>();
		activateEmptyFileMock();
		addPluginHost(storage);
		const firstRun = await startPlugin();

		await firstRun.handleMessage({ type: 'SAVE_JSON', jsonText });
		expect(sentOfType(firstRun.sent, 'SAVE_ERROR')).toHaveLength(0);
		expect(sentOfType(firstRun.sent, 'SAVE_SUCCESS')).toHaveLength(1);
		expect(storage.get(STORAGE_KEY)).toEqual({ jsonText });

		const secondRun = await startPlugin();
		expect(sentOfType(secondRun.sent, 'LOAD_JSON').map(message => message.saved?.jsonText)).toEqual([jsonText]);
	});

	it('opens the editor, not the start screen, when the only saved text has an error', async () => {
		activateEmptyFileMock();
		addPluginHost(new Map([[STORAGE_KEY, { jsonText: '{ "semantic": ' }]]));
		const { sent } = await startPlugin();

		await vi.waitFor(() => expect(sentOfType(sent, 'STARTUP_INFO').map(message => message.showStartScreen)).toEqual([false]));
	});

	it('shows the start screen with the number of variables when nothing is saved', async () => {
		activateEmptyFileMock();
		addPluginHost(new Map());
		const collection = figma.variables.createVariableCollection('base');
		figma.variables.createVariable('gap', collection, 'FLOAT');
		figma.variables.createVariable('blue', collection, 'COLOR');
		const { sent } = await startPlugin();

		await vi.waitFor(() =>
			expect(sentOfType(sent, 'STARTUP_INFO')).toEqual([{ type: 'STARTUP_INFO', showStartScreen: true, variableCount: 2 }])
		);
	});

	it('reports a failed save', async () => {
		activateEmptyFileMock();
		addPluginHost(new Map());
		const { handleMessage, sent } = await startPlugin();
		vi.spyOn(figma.clientStorage, 'setAsync').mockRejectedValue(new Error('disk full'));

		await handleMessage({ type: 'SAVE_JSON', jsonText: WRITTEN_TEXT });
		expect(sentOfType(sent, 'SAVE_ERROR')).toHaveLength(1);
		expect(sentOfType(sent, 'SAVE_SUCCESS')).toHaveLength(0);
	});

	it('reports a stored entry that cannot be read, in the editor and not the start screen', async () => {
		activateEmptyFileMock();
		addPluginHost(new Map([[STORAGE_KEY, { unexpected: true }]]));
		const { sent } = await startPlugin();

		expect(sentOfType(sent, 'LOAD_ERROR')).toHaveLength(1);
		expect(sentOfType(sent, 'LOAD_JSON')).toHaveLength(0);
		await vi.waitFor(() => expect(sentOfType(sent, 'STARTUP_INFO').map(message => message.showStartScreen)).toEqual([false]));
	});
});
