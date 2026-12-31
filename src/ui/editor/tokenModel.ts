import { StateField } from '@codemirror/state';
import type { Text } from '@codemirror/state';
import { computeValues } from '@core/computedValues';
import type { ComputedValue } from '@core/computedValues';
import type { TokenJSON } from '@core/types';
import { validateSchema } from '@core/validator';

export interface TokenModel {
	json: TokenJSON;
	values: ComputedValue[];
	/** False while the text is broken and these are the tokens it had before. */
	isCurrent: boolean;
}

const EMPTY_MODEL: TokenModel = { json: {}, values: [], isCurrent: true };

/** The tokens in the editor text. While the text is broken, as it often is mid-typing, the last good ones stay. */
export const tokenModel = StateField.define<TokenModel>({
	create: state => readModel(state.doc) ?? EMPTY_MODEL,
	update: (model, transaction) => (transaction.docChanged ? readModel(transaction.newDoc) ?? { ...model, isCurrent: false } : model),
});

function readModel(doc: Text): TokenModel | null {
	const text = doc.toString();
	if (text.trim() === '') return EMPTY_MODEL;

	const json = parseTokens(text);
	return json && { json, values: computeValues(json), isCurrent: true };
}

/** Returns the tokens of the text, or null while it is not valid token JSON. */
export function parseTokens(jsonText: string): TokenJSON | null {
	try {
		const schema = validateSchema(JSON.parse(jsonText));
		return schema.valid ? schema.data : null;
	} catch {
		// Not JSON yet: the list of problems says so.
		return null;
	}
}
