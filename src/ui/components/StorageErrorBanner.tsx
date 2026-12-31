import { h } from 'preact';
import { Banner, IconWarning16 } from '@create-figma-plugin/ui';

interface StorageErrorBannerProps {
	message: string;
}

/** Banner for a failed load or save. Kept apart from validation errors, which block Apply. */
export function StorageErrorBanner({ message }: StorageErrorBannerProps) {
	return (
		<div class="error-display">
			<Banner icon={<IconWarning16 />} variant="warning">{message}</Banner>
		</div>
	);
}
