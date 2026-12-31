import { h } from 'preact';
import { Button, IconCheck16 } from '@create-figma-plugin/ui';
import type { ApplyStatus } from '@core/messages';
import { pluralize } from '@ui/pluralize';

const APPLY_LABELS: Record<ApplyStatus, string> = {
	idle: 'Apply to Variables',
	queued: 'Apply queued…',
	running: 'Applying…',
};

interface FooterProps {
	tokenCount: number;
	collectionCount: number;
	isSaved: boolean;
	onApply: () => void;
	hasErrors: boolean;
	isEmpty: boolean;
	applyStatus: ApplyStatus;
}

/** Row below the editor: what the JSON holds, and the button that applies it. */
export function Footer({ tokenCount, collectionCount, isSaved, onApply, hasErrors, isEmpty, applyStatus }: FooterProps) {
	return (
		<div class="footer">
			{tokenCount > 0 && <span>{`${pluralize(tokenCount, 'token')}, ${pluralize(collectionCount, 'collection')}`}</span>}
			{isSaved && (
				<span class="footer-saved">
					<IconCheck16 />
					Saved
				</span>
			)}
			{!isEmpty && (
				<div class="footer-apply">
					<Button onClick={onApply} disabled={hasErrors || applyStatus === 'running'}>{APPLY_LABELS[applyStatus]}</Button>
				</div>
			)}
		</div>
	);
}
