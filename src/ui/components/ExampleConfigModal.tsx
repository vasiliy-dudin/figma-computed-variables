import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Button, Checkbox, Modal, RadioButtons, Stack } from '@create-figma-plugin/ui';
import type { ExampleOptions } from '@core/starterExample';

type ModeCount = ExampleOptions['modeCount'];

const MODE_OPTIONS: { value: ModeCount; children: string }[] = [
	{ value: '1', children: '1 mode' },
	{ value: '2', children: '2 modes' },
];

interface ExampleConfigModalProps {
	open: boolean;
	onClose: () => void;
	onConfirm: (options: ExampleOptions) => void;
}

/** Settings of the example. Offered only while the editor is empty, so that it never replaces any text. */
export function ExampleConfigModal({ open, onClose, onConfirm }: ExampleConfigModalProps) {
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
			title="Set up the example"
			onCloseButtonClick={onClose}
			onEscapeKeyDown={onClose}
			onOverlayClick={onClose}
		>
			<div class="modal-body">
				<Stack space="medium">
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
						<Button onClick={handleConfirm}>Load example</Button>
					</div>
				</Stack>
			</div>
		</Modal>
	);
}
