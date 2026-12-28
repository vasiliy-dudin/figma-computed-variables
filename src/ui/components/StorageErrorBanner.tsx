import { h } from 'preact';
import { Banner } from '@create-figma-plugin/ui';

interface StorageErrorBannerProps {
	message: string;
}

/** Banner for a failed load or save. Kept apart from validation errors, which block Apply. */
export function StorageErrorBanner({ message }: StorageErrorBannerProps) {
	return (
		<div class="error-display">
			<Banner icon="⚠" variant="warning">{message}</Banner>
		</div>
	);
}
