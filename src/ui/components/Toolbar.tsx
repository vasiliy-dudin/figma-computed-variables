import { Button } from '@create-figma-plugin/ui';
import { h } from 'preact';
import { useState } from 'preact/hooks';
import { ImportConfirmModal } from './ImportConfirmModal';
import type { ApplyStatus } from '@core/messages';

interface ToolbarProps {
	onImport: () => void;
	onApply: () => void;
	onLoadExample: () => void;
	hasErrors: boolean;
	isEmpty: boolean;
	applyStatus: ApplyStatus;
}

export function Toolbar({
	onImport,
	onApply,
	onLoadExample,
	hasErrors,
	isEmpty,
	applyStatus,
}: ToolbarProps) {
	const [isImportConfirmOpen, setIsImportConfirmOpen] = useState(false);

	function handleImportConfirm(): void {
		setIsImportConfirmOpen(false);
		onImport();
	}

	if (isEmpty) {
		return (
			<div class="toolbar">
				<Button onClick={onImport} secondary>Import from Variables</Button>
				<Button onClick={onLoadExample} secondary>Load an example</Button>
			</div>
		);
	}

	return (
		<div class="toolbar toolbar--between">
			<Button onClick={() => setIsImportConfirmOpen(true)} secondary>Import from Variables</Button>
			<Button onClick={onApply} disabled={hasErrors || applyStatus === 'running'}>
				{applyStatus === 'queued' ? 'Apply queued…' : applyStatus === 'running' ? 'Applying…' : 'Apply to Variables'}
			</Button>
			<ImportConfirmModal
				open={isImportConfirmOpen}
				onClose={() => setIsImportConfirmOpen(false)}
				onConfirm={handleImportConfirm}
			/>
		</div>
	);
}
