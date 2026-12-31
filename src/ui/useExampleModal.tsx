import { h } from 'preact';
import type { VNode } from 'preact';
import { useState } from 'preact/hooks';
import type { ExampleOptions } from '@core/starterExample';
import { ExampleConfigModal } from '@ui/components/ExampleConfigModal';

/** Returns the settings of the example, to be rendered on every screen, and what opens them. */
export function useExampleModal(isEditorEmpty: boolean, onLoad: (options: ExampleOptions) => void): [VNode, () => void] {
	const [isOpen, setIsOpen] = useState(false);

	function handleConfirm(options: ExampleOptions): void {
		setIsOpen(false);
		onLoad(options);
	}

	// The key keeps it the same modal when the start screen gives way to the editor: one that is
	// removed while open leaves its styles on the page.
	const modal = (
		<ExampleConfigModal
			key="example"
			open={isOpen && isEditorEmpty}
			onClose={() => setIsOpen(false)}
			onConfirm={handleConfirm}
		/>
	);
	return [modal, () => setIsOpen(true)];
}
