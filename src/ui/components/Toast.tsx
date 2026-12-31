import { h } from 'preact';
import { IconCheck16 } from '@create-figma-plugin/ui';
import type { ToastState } from '@ui/useToast';

interface ToastProps {
	toast: ToastState | null;
}

/** The short message on screen. Its container is always there: screen readers announce only what appears inside a known one. */
export function Toast({ toast }: ToastProps) {
	return (
		<div role="status">
			{toast && (
				<div key={toast.id} class="toast">
					<IconCheck16 />
					{toast.message}
				</div>
			)}
		</div>
	);
}
