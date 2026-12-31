import type { TokenJSON, ValidationError } from '@core/types';
import { validate } from '@core/validator';
import { createJsonSyntaxError } from './editor/tokenPositions';

interface TextValidation {
	errors: ValidationError[];
	/** The tokens, when the text has no errors. */
	json: TokenJSON | null;
}

/** Checks the editor text: that it is JSON, and that Apply could write its tokens. */
export function validateText(jsonText: string): TextValidation {
	if (jsonText.trim() === '') return { errors: [], json: {} };

	try {
		const result = validate(JSON.parse(jsonText));
		return result.valid ? { errors: [], json: result.data } : { errors: result.errors, json: null };
	} catch (err) {
		const details = err instanceof Error ? err.message : String(err);
		return { errors: [createJsonSyntaxError(`This is not valid JSON. ${details}`)], json: null };
	}
}
