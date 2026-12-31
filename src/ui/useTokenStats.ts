import { useState } from 'preact/hooks';
import { countTokens } from '@core/tokenUtils';
import type { TokenJSON } from '@core/types';

interface TokenStats {
	tokenCount: number;
	collectionCount: number;
}

/** Holds the counts shown in the footer; returns them and the function that counts a new JSON. */
export function useTokenStats(): [TokenStats, (json: TokenJSON) => void] {
	const [stats, setStats] = useState<TokenStats>({ tokenCount: 0, collectionCount: 0 });
	return [stats, json => setStats({ tokenCount: countTokens(json), collectionCount: Object.keys(json).length })];
}
