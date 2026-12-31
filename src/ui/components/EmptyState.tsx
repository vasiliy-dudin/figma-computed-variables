import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Button } from '@create-figma-plugin/ui';
import { pluralize } from '@ui/pluralize';

interface EmptyStateProps {
	/** How many variables the Figma file already has. */
	variableCount: number;
	onImport: () => void;
	onStartWithExample: () => void;
	onStartFromScratch: () => void;
}

/** First screen of a file without saved JSON: one suggested way to start, and an empty editor beside it. */
export function EmptyState({ variableCount, onImport, onStartWithExample, onStartFromScratch }: EmptyStateProps) {
	const [isImporting, setIsImporting] = useState(false);

	function handleImport(): void {
		setIsImporting(true);
		onImport();
	}

	return (
		<div class="empty-state">
			<h1 class="empty-state-heading">
				{variableCount > 0 ? `This file has ${pluralize(variableCount, 'variable')}` : 'This file has no variables yet'}
			</h1>
			<div class="empty-state-actions">
				{variableCount > 0
					? <Button onClick={handleImport} loading={isImporting}>Import variables</Button>
					: <Button onClick={onStartWithExample}>Start with an example</Button>}
				<Button onClick={onStartFromScratch} secondary>Start from scratch</Button>
			</div>
		</div>
	);
}
