import { h } from 'preact';
import { Button, Modal } from '@create-figma-plugin/ui';

interface ImportConfirmModalProps {
	open: boolean;
	onClose: () => void;
	onConfirm: () => void;
}

/** Asks before Import replaces the editor text: Figma holds computed values, so expressions would be lost. */
export function ImportConfirmModal({ open, onClose, onConfirm }: ImportConfirmModalProps) {
	return (
		<Modal
			open={open}
			title="Replace the current JSON?"
			onCloseButtonClick={onClose}
			onEscapeKeyDown={onClose}
			onOverlayClick={onClose}
		>
			<div class="modal-body">
				<p class="modal-text">
					Import replaces everything in the editor. Expressions such as math or darken() come back as computed values. Copy the JSON first if you need it.
				</p>
				<div class="modal-actions">
					<Button secondary onClick={onClose}>Cancel</Button>
					<Button onClick={onConfirm}>Replace</Button>
				</div>
			</div>
		</Modal>
	);
}
