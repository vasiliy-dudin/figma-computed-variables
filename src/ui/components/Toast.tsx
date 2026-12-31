import { h } from 'preact';
import { IconCheck16 } from '@create-figma-plugin/ui';

interface ToastProps {
	message: string;
}

export function Toast({ message }: ToastProps) {
	return (
		<div class="toast">
			<IconCheck16 />
			{message}
		</div>
	);
}
