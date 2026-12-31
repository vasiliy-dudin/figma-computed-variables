import { h } from 'preact';
import { IconButton, IconClose16 } from '@create-figma-plugin/ui';

interface StarterHintProps {
	onClose: () => void;
}

/** The one thing to try in the starter example. */
export function StarterHint({ onClose }: StarterHintProps) {
	return (
		<div class="hint hint--below-editor">
			<span class="hint-text">
				Try it: change 8 to 10, then click <strong>Apply to Variables</strong>.
			</span>
			<IconButton aria-label="Close" onClick={onClose}>
				<IconClose16 />
			</IconButton>
		</div>
	);
}
