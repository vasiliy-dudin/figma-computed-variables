import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { AUTOSAVE_DELAY_MS, createAutosave } from '../autosave';
import type { Autosave } from '../autosave';

describe('createAutosave', () => {
	let onSave: Mock<(text: string) => void>;
	let onSavedChange: Mock<(isSaved: boolean) => void>;
	let autosave: Autosave;

	function savedTexts(): string[] {
		return onSave.mock.calls.map(([text]) => text);
	}

	beforeEach(() => {
		vi.useFakeTimers();
		onSave = vi.fn();
		onSavedChange = vi.fn();
		autosave = createAutosave(onSave, onSavedChange);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('saves only the last text, once it stops changing', () => {
		autosave.textChanged('a');
		vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 1);
		autosave.textChanged('ab');
		vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 1);
		expect(savedTexts()).toEqual([]);

		vi.advanceTimersByTime(1);
		expect(savedTexts()).toEqual(['ab']);
	});

	it('saveNow saves at once and only once', () => {
		autosave.textChanged('a');
		autosave.saveNow();
		autosave.saveNow();
		vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
		expect(savedTexts()).toEqual(['a']);
	});

	it('does not save the empty text the editor starts with', () => {
		autosave.textChanged('');
		autosave.saveNow();
		expect(savedTexts()).toEqual([]);
	});

	it('does not save a loaded text, but saves clearing it', () => {
		autosave.textLoaded('a');
		autosave.textChanged('a');
		vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
		expect(savedTexts()).toEqual([]);

		autosave.textChanged('');
		vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
		expect(savedTexts()).toEqual(['']);
	});

	it('drops a pending save when a text is loaded over it', () => {
		autosave.textChanged('typed before loading');
		autosave.textLoaded('a');
		vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
		expect(savedTexts()).toEqual([]);
	});

	it('after a failed save sends the unchanged text again, but not by itself', () => {
		autosave.textChanged('a');
		autosave.saveNow();
		autosave.saveFailed();
		vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
		expect(savedTexts()).toEqual(['a']);

		autosave.saveNow();
		expect(savedTexts()).toEqual(['a', 'a']);
	});

	it('reports a text as saved only after the answer', () => {
		autosave.textChanged('a');
		expect(onSavedChange).toHaveBeenLastCalledWith(false);
		autosave.saveNow();
		expect(onSavedChange).toHaveBeenLastCalledWith(false);
		autosave.saveSucceeded();
		expect(onSavedChange).toHaveBeenLastCalledWith(true);
	});

	it('waits for the newest save when two are on their way', () => {
		autosave.textChanged('a');
		autosave.saveNow();
		autosave.textChanged('ab');
		autosave.saveNow();
		autosave.saveSucceeded();
		expect(onSavedChange).toHaveBeenLastCalledWith(false);
		autosave.saveSucceeded();
		expect(onSavedChange).toHaveBeenLastCalledWith(true);
	});

	it('does not report a failed save as saved, but does report a loaded text', () => {
		autosave.textChanged('a');
		autosave.saveNow();
		autosave.saveFailed();
		expect(onSavedChange).toHaveBeenLastCalledWith(false);
		autosave.textLoaded('b');
		expect(onSavedChange).toHaveBeenLastCalledWith(true);
	});
});
