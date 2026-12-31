import { Button, IconButton, IconClose16 } from '@create-figma-plugin/ui';
import { h } from 'preact';
import { useState } from 'preact/hooks';
import { ImportConfirmModal } from './ImportConfirmModal';

interface ToolbarProps {
	onImport: () => void;
	onLoadExample: () => void;
	onToggleSearch: () => void;
	isSearchOpen: boolean;
	isEmpty: boolean;
}

/** What can be done with the text in the editor: fill it, and search in it. */
export function Toolbar({ onImport, onLoadExample, onToggleSearch, isSearchOpen, isEmpty }: ToolbarProps) {
	const [isImportConfirmOpen, setIsImportConfirmOpen] = useState(false);
	// Clearing the text while the panel is open must leave a way to close it.
	const canToggleSearch = !isEmpty || isSearchOpen;

	function handleImportConfirm(): void {
		setIsImportConfirmOpen(false);
		onImport();
	}

	return (
		<div class="toolbar">
			<Button onClick={isEmpty ? onImport : () => setIsImportConfirmOpen(true)} secondary>Import from Variables</Button>
			{isEmpty && <Button onClick={onLoadExample} secondary>Load an example</Button>}
			{canToggleSearch && (
				<Button aria-expanded={isSearchOpen} onClick={onToggleSearch} secondary>Find and replace</Button>
			)}
			{isSearchOpen && (
				<IconButton aria-label="Close find and replace" title="Close" onClick={onToggleSearch}>
					<IconClose16 />
				</IconButton>
			)}
			<ImportConfirmModal
				open={isImportConfirmOpen}
				onClose={() => setIsImportConfirmOpen(false)}
				onConfirm={handleImportConfirm}
			/>
		</div>
	);
}
