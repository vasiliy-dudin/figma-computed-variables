import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { AUTOSAVE_DELAY_MS, createAutosave } from '../autosave';
import type { Autosave } from '../autosave';

describe('createAutosave', () => {
	let onSave: Mock<(text: string) => void>;
	let autosave: Autosave;

	function savedTexts(): string[] {
		return onSave.mock.calls.map(([text]) => text);
	}

	beforeEach(() => {
		vi.useFakeTimers();
		onSave = vi.fn();
		autosave = createAutosave(onSave);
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
});
