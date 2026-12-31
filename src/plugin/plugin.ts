import { PLUGIN } from "@common/networkSides";
import { PLUGIN_CHANNEL } from "@plugin/plugin.network";
import { Networker } from "monorepo-networker";
import { loadJSON, saveJSON } from "@plugin/storage";
import { readVariableCollections } from "@plugin/variableReader";
import { applyToVariables } from "@plugin/variableWriter";
import { validate } from "@core/validator";
import { parseOrderedJson, toPlainJson } from "@core/orderedJson";
import { stringifyCollections, toTokenJSON } from "@core/orderedTokenTree";
import { readWrittenOrder } from "@core/writtenOrder";
import type { TokenJSONOrder } from "@core/writtenOrder";
import { sendToUI, onUIMessage } from "@plugin/messaging";
import type { ApplyStatus } from "@core/messages";
import type { TokenJSON } from "@core/types";

interface PendingApply {
	json: TokenJSON;
	writtenOrder: TokenJSONOrder;
}

let pendingApply: PendingApply | null = null;
let applyStatus: ApplyStatus = 'idle';
let applyInFlight = false;

async function bootstrap() {
	Networker.initialize(PLUGIN, PLUGIN_CHANNEL);

	figma.showUI(__html__, {
		width: 600,
		height: 700,
		title: "Computed Variables",
		themeColors: true,
	});

	console.log("Computed Variables plugin initialized");
	sendApplyStatus(applyStatus);

	const hasSavedText = await loadSavedTokens();

	// Listen for messages from UI. Registered before the variables are read, which can take long
	// in a large file: the editor is already usable, and its autosaves would be lost.
	onUIMessage(async (msg) => {
		try {
			switch (msg.type) {
				case 'IMPORT_VARIABLES': {
					const { collections, skippedVariables } = await readVariableCollections();
					sendToUI({
						type: 'IMPORT_SUCCESS',
						json: toTokenJSON(collections),
						jsonText: stringifyCollections(collections),
						skippedVariables,
					});
					break;
				}

				case 'APPLY_TO_VARIABLES': {
					queueApply(msg.jsonText);
					break;
				}

				case 'SAVE_JSON': {
					// Not validated: autosave must keep unfinished edits too.
					await saveJSON(msg.jsonText);
					break;
				}

				case 'RESIZE_WINDOW': {
					figma.ui.resize(msg.width, msg.height);
					break;
				}
			}
		} catch (err) {
			console.error("Error handling message:", err);
			if (msg.type === 'SAVE_JSON') {
				sendToUI({ type: 'SAVE_ERROR' });
			} else if (msg.type === 'IMPORT_VARIABLES') {
				sendToUI({ type: 'IMPORT_ERROR', error: err instanceof Error ? err.message : String(err) });
			} else {
				sendToUI({
					type: 'APPLY_ERROR',
					errors: [{
						collection: 'unknown',
						token: 'unknown',
						errorType: 'schema',
						message: err instanceof Error ? err.message : String(err)
					}]
				});
			}
		}
	});

	await sendStartupInfo(hasSavedText);
}

bootstrap();

/** Send the saved text to the UI; returns whether there is any, so that the editor opens and not the start screen. */
async function loadSavedTokens(): Promise<boolean> {
	try {
		const saved = await loadJSON();
		sendToUI({ type: 'LOAD_JSON', saved });
		return saved !== null && saved.jsonText.trim() !== '';
	} catch (err) {
		console.error("Error loading saved JSON:", err);
		sendToUI({ type: 'LOAD_ERROR' });
		// The start screen would hide the error, and starting from it would overwrite the stored entry.
		return true;
	}
}

async function sendStartupInfo(hasSavedText: boolean): Promise<void> {
	if (hasSavedText) {
		sendToUI({ type: 'STARTUP_INFO', showStartScreen: false, variableCount: 0 });
		return;
	}

	try {
		const collections = await figma.variables.getLocalVariableCollectionsAsync();
		const variableCount = collections.reduce((count, { variableIds }) => count + variableIds.length, 0);
		sendToUI({ type: 'STARTUP_INFO', showStartScreen: true, variableCount });
	} catch (err) {
		console.error("Error reading variable collections:", err);
	}
}

function queueApply(jsonText: string): void {
	const document = parseOrderedJson(jsonText);
	const validationResult = validate(toPlainJson(document));
	if (!validationResult.valid) {
		sendToUI({ type: 'APPLY_ERROR', errors: validationResult.errors });
		return;
	}

	pendingApply = { json: validationResult.data, writtenOrder: readWrittenOrder(document) };
	if (applyInFlight) {
		if (applyStatus !== 'queued') {
			sendApplyStatus('queued');
		}
		return;
	}

	void processApplyQueue();
}

async function processApplyQueue(): Promise<void> {
	if (applyInFlight) return;
	const next = pendingApply;
	if (!next) {
		sendApplyStatus('idle');
		return;
	}

	pendingApply = null;
	applyInFlight = true;
	sendApplyStatus('running');

	try {
		const result = await applyToVariables(next.json, next.writtenOrder);
		if (result.errors.length > 0) {
			sendToUI({ type: 'APPLY_ERROR', errors: result.errors });
		} else {
			sendToUI({
				type: 'APPLY_SUCCESS',
				preservedComposedColors: result.preservedComposedColors,
				rejectedComposedColors: result.rejectedComposedColors,
			});
		}
	} catch (err) {
		console.error('Error applying variables:', err);
		const message = err instanceof Error ? err.message : String(err);
		sendToUI({
			type: 'APPLY_ERROR',
			errors: [{
				collection: 'unknown',
				token: 'unknown',
				errorType: 'schema',
				message,
			}],
		});
	} finally {
		applyInFlight = false;
		if (pendingApply) {
			sendApplyStatus('queued');
			void processApplyQueue();
		} else {
			sendApplyStatus('idle');
		}
	}
}

function sendApplyStatus(state: ApplyStatus): void {
	applyStatus = state;
	sendToUI({ type: 'APPLY_STATUS', state });
}
