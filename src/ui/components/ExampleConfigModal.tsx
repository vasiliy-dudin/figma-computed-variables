import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Button, Checkbox, Modal, RadioButtons, Stack } from '@create-figma-plugin/ui';
import type { ExampleOptions } from '@core/constants';

type ModeCount = ExampleOptions['modeCount'];

const MODE_OPTIONS: { value: ModeCount; children: string }[] = [
	{ value: '1', children: '1 mode' },
	{ value: '2', children: '2 modes' },
];

interface ExampleConfigModalProps {
	open: boolean;
	/** The editor has text, which the example would replace. */
	isReplacing: boolean;
	onClose: () => void;
	onConfirm: (options: ExampleOptions) => void;
}

export function ExampleConfigModal({ open, isReplacing, onClose, onConfirm }: ExampleConfigModalProps) {
	const [modeCount, setModeCount] = useState<ModeCount>('1');
	const [includeDescription, setIncludeDescription] = useState(false);
	const [includeScope, setIncludeScope] = useState(false);

	// Reset to defaults each time the modal opens
	useEffect(() => {
		if (open) {
			setModeCount('1');
			setIncludeDescription(false);
			setIncludeScope(false);
		}
	}, [open]);

	function handleModeChange(value: string): void {
		const option = MODE_OPTIONS.find((candidate) => candidate.value === value);
		if (option) setModeCount(option.value);
	}

	function handleConfirm(): void {
		onConfirm({ modeCount, includeDescription, includeScope });
	}

	return (
		<Modal
			open={open}
			title="Load a bigger example"
			onCloseButtonClick={onClose}
			onEscapeKeyDown={onClose}
			onOverlayClick={onClose}
		>
			<div class="modal-body">
				<Stack space="medium">
					{isReplacing && <p class="modal-note">This replaces everything in the editor. Copy the JSON first if you need it.</p>}

					<div class="section-label">Modes</div>
					<RadioButtons options={MODE_OPTIONS} value={modeCount} onValueChange={handleModeChange} />

					<div class="section-label">Optional fields</div>
					<Checkbox value={includeDescription} onValueChange={setIncludeDescription}>
						Include $description
					</Checkbox>
					<Checkbox value={includeScope} onValueChange={setIncludeScope}>
						Include $scope
					</Checkbox>

					<div class="modal-actions">
						<Button secondary onClick={onClose}>Cancel</Button>
						<Button onClick={handleConfirm}>{isReplacing ? 'Replace' : 'Load example'}</Button>
					</div>
				</Stack>
			</div>
		</Modal>
	);
}
